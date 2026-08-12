import { prisma } from "./db";

function daysAgo(n: number) {
  return new Date(Date.now() - n * 86_400_000);
}

export type TickerSentiment = {
  ticker: string;
  companyName: string;
  sector: string | null;
  buyValue: number;
  sellValue: number;
  buyCount: number;
  sellCount: number;
  netValue: number;
  uniqueBuyers: number;
  uniqueSellers: number;
  /** -100..+100 rough score from net / total activity */
  score: number;
};

export async function tickerSentiments(
  windowDays = 90,
  limit = 50,
): Promise<TickerSentiment[]> {
  const since = daysAgo(windowDays);
  const txs = await prisma.transaction.findMany({
    where: {
      isDerivative: false,
      tradeType: { in: ["P", "S", "S+OE"] },
      filingDate: { gte: since },
    },
    include: { company: true },
  });

  const map = new Map<
    string,
    TickerSentiment & { buyers: Set<string>; sellers: Set<string> }
  >();

  for (const t of txs) {
    let row = map.get(t.ticker);
    if (!row) {
      row = {
        ticker: t.ticker,
        companyName: t.company.name,
        sector: t.company.sector,
        buyValue: 0,
        sellValue: 0,
        buyCount: 0,
        sellCount: 0,
        netValue: 0,
        uniqueBuyers: 0,
        uniqueSellers: 0,
        score: 0,
        buyers: new Set(),
        sellers: new Set(),
      };
      map.set(t.ticker, row);
    }
    const v = t.value ?? 0;
    if (t.tradeType === "P") {
      row.buyValue += v;
      row.buyCount++;
      row.buyers.add(t.insiderId);
    } else {
      row.sellValue += v;
      row.sellCount++;
      row.sellers.add(t.insiderId);
    }
  }

  return [...map.values()]
    .map((r) => {
      const total = r.buyValue + r.sellValue;
      const net = r.buyValue - r.sellValue;
      const score = total > 0 ? (net / total) * 100 : 0;
      return {
        ticker: r.ticker,
        companyName: r.companyName,
        sector: r.sector,
        buyValue: r.buyValue,
        sellValue: r.sellValue,
        buyCount: r.buyCount,
        sellCount: r.sellCount,
        netValue: net,
        uniqueBuyers: r.buyers.size,
        uniqueSellers: r.sellers.size,
        score,
      };
    })
    .sort((a, b) => Math.abs(b.netValue) - Math.abs(a.netValue))
    .slice(0, limit);
}

export async function sectorHeatmap(windowDays = 90) {
  const sentiments = await tickerSentiments(windowDays, 500);
  const bySector = new Map<
    string,
    { sector: string; buyValue: number; sellValue: number; tickers: number; netValue: number }
  >();
  for (const s of sentiments) {
    const key = s.sector || "Unknown";
    const row = bySector.get(key) ?? {
      sector: key,
      buyValue: 0,
      sellValue: 0,
      tickers: 0,
      netValue: 0,
    };
    row.buyValue += s.buyValue;
    row.sellValue += s.sellValue;
    row.netValue += s.netValue;
    row.tickers++;
    bySector.set(key, row);
  }
  return [...bySector.values()].sort((a, b) => b.buyValue + b.sellValue - (a.buyValue + a.sellValue));
}

export async function marketOverview(windowDays = 30) {
  const since = daysAgo(windowDays);
  const txs = await prisma.transaction.findMany({
    where: { filingDate: { gte: since }, isDerivative: false },
  });
  let buyValue = 0;
  let sellValue = 0;
  let buyCount = 0;
  let sellCount = 0;
  let awardCount = 0;
  let lateFilings = 0;
  for (const t of txs) {
    if (t.filingDelayDays > 2) lateFilings++;
    if (t.tradeType === "P") {
      buyValue += t.value ?? 0;
      buyCount++;
    } else if (t.tradeType === "S" || t.tradeType.startsWith("S")) {
      sellValue += t.value ?? 0;
      sellCount++;
    } else if (t.tradeType === "A") {
      awardCount++;
    }
  }
  return {
    windowDays,
    buyValue,
    sellValue,
    netValue: buyValue - sellValue,
    buyCount,
    sellCount,
    awardCount,
    lateFilings,
    totalFilings: txs.length,
    buySellRatio: sellValue > 0 ? buyValue / sellValue : buyValue > 0 ? Infinity : 0,
  };
}

export type InsiderLeader = {
  insiderId: string;
  name: string;
  tickers: string[];
  titles: string[];
  purchaseCount: number;
  totalBought: number;
  totalSold: number;
  winRate1M: number | null;
  winRate6M: number | null;
  avgReturn1M: number | null;
  scoredTrades: number;
};

export async function insiderLeaderboard(opts?: {
  windowDays?: number;
  minPurchases?: number;
  limit?: number;
}): Promise<InsiderLeader[]> {
  const windowDays = opts?.windowDays ?? 365;
  const minPurchases = opts?.minPurchases ?? 1;
  const limit = opts?.limit ?? 25;
  const since = daysAgo(windowDays);

  const insiders = await prisma.insider.findMany({
    include: {
      roles: { include: { company: true } },
      transactions: {
        where: { filingDate: { gte: since }, isDerivative: false },
      },
    },
  });

  const leaders: InsiderLeader[] = [];
  for (const i of insiders) {
    const purchases = i.transactions.filter((t) => t.tradeType === "P");
    const sales = i.transactions.filter(
      (t) => t.tradeType === "S" || t.tradeType.startsWith("S"),
    );
    if (purchases.length < minPurchases && sales.length === 0) continue;

    let wins = 0;
    let scored = 0;
    let sumRet = 0;
    let wins6 = 0;
    let scored6 = 0;
    for (const t of purchases) {
      const perf = JSON.parse(t.perfJson || "{}") as Record<string, number | null>;
      if (perf["1M"] != null) {
        scored++;
        sumRet += perf["1M"];
        if (perf["1M"] > 0) wins++;
      }
      if (perf["6M"] != null) {
        scored6++;
        if (perf["6M"] > 0) wins6++;
      }
    }

    leaders.push({
      insiderId: i.id,
      name: i.canonicalName,
      tickers: [...new Set(i.roles.map((r) => r.company.ticker))],
      titles: [...new Set(i.roles.map((r) => r.title))],
      purchaseCount: purchases.length,
      totalBought: purchases.reduce((s, t) => s + (t.value ?? 0), 0),
      totalSold: sales.reduce((s, t) => s + (t.value ?? 0), 0),
      winRate1M: scored ? (wins / scored) * 100 : null,
      winRate6M: scored6 ? (wins6 / scored6) * 100 : null,
      avgReturn1M: scored ? sumRet / scored : null,
      scoredTrades: scored,
    });
  }

  return leaders
    .sort((a, b) => {
      const ar = a.avgReturn1M ?? -999;
      const br = b.avgReturn1M ?? -999;
      if (br !== ar) return br - ar;
      return b.totalBought - a.totalBought;
    })
    .slice(0, limit);
}

export async function topBuyersSellers(kind: "buy" | "sell", windowDays = 90, limit = 20) {
  const since = daysAgo(windowDays);
  const typeFilter =
    kind === "buy"
      ? { tradeType: "P" as const }
      : { tradeType: { in: ["S", "S+OE"] } };

  const txs = await prisma.transaction.findMany({
    where: {
      ...typeFilter,
      isDerivative: false,
      filingDate: { gte: since },
    },
    include: { insider: true, company: true },
  });

  const map = new Map<
    string,
    {
      insiderId: string;
      name: string;
      value: number;
      count: number;
      tickers: Set<string>;
    }
  >();
  for (const t of txs) {
    const row = map.get(t.insiderId) ?? {
      insiderId: t.insiderId,
      name: t.insider.canonicalName,
      value: 0,
      count: 0,
      tickers: new Set<string>(),
    };
    row.value += t.value ?? 0;
    row.count++;
    row.tickers.add(t.ticker);
    map.set(t.insiderId, row);
  }

  return [...map.values()]
    .map((r) => ({
      insiderId: r.insiderId,
      name: r.name,
      value: r.value,
      count: r.count,
      tickers: [...r.tickers],
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);
}

/** Unusual: large ΔOwn, big $ vs typical, or late filing + buy */
export async function unusualTrades(limit = 40) {
  const since = daysAgo(180);
  const txs = await prisma.transaction.findMany({
    where: {
      isDerivative: false,
      tradeType: { in: ["P", "S"] },
      filingDate: { gte: since },
      value: { gte: 50_000 },
    },
    include: {
      insider: { include: { roles: true } },
      company: true,
      filing: true,
    },
    orderBy: { filingDate: "desc" },
    take: 400,
  });

  type Scored = (typeof txs)[number] & {
    unusualScore: number;
    reasons: string[];
  };

  const scored: Scored[] = [];
  for (const t of txs) {
    const reasons: string[] = [];
    let score = 0;
    if ((t.deltaOwnPct ?? 0) >= 25) {
      score += 30;
      reasons.push(`ΔOwn ${t.deltaOwnPct!.toFixed(0)}%`);
    } else if ((t.deltaOwnPct ?? 0) <= -25) {
      score += 25;
      reasons.push(`ΔOwn ${t.deltaOwnPct!.toFixed(0)}%`);
    }
    if ((t.value ?? 0) >= 1_000_000) {
      score += 35;
      reasons.push("≥$1M");
    } else if ((t.value ?? 0) >= 250_000) {
      score += 15;
      reasons.push("≥$250k");
    }
    if (t.tradeType === "P" && t.filingDelayDays <= 1) {
      score += 10;
      reasons.push("fast filing");
    }
    if (t.tradeType === "P" && t.filingDelayDays >= 5) {
      score += 8;
      reasons.push(`late ${t.filingDelayDays}d`);
    }
    const role = t.insider.roles.find((r) => r.companyId === t.companyId);
    if (role && /CEO|CFO|Pres/i.test(role.title) && t.tradeType === "P") {
      score += 20;
      reasons.push(role.title);
    }
    if (score >= 25) {
      scored.push({ ...t, unusualScore: score, reasons });
    }
  }

  return scored.sort((a, b) => b.unusualScore - a.unusualScore).slice(0, limit);
}

export async function buyingStreaks(minStreak = 2, limit = 20) {
  const since = daysAgo(365);
  const buys = await prisma.transaction.findMany({
    where: {
      tradeType: "P",
      isDerivative: false,
      filingDate: { gte: since },
    },
    include: { insider: true, company: true },
    orderBy: { tradeDate: "asc" },
  });

  const byKey = new Map<string, typeof buys>();
  for (const b of buys) {
    const key = `${b.insiderId}:${b.ticker}`;
    const list = byKey.get(key) ?? [];
    list.push(b);
    byKey.set(key, list);
  }

  const streaks: {
    insiderId: string;
    name: string;
    ticker: string;
    companyName: string;
    count: number;
    totalValue: number;
    first: Date;
    last: Date;
  }[] = [];

  for (const [, list] of byKey) {
    if (list.length < minStreak) continue;
    streaks.push({
      insiderId: list[0].insiderId,
      name: list[0].insider.canonicalName,
      ticker: list[0].ticker,
      companyName: list[0].company.name,
      count: list.length,
      totalValue: list.reduce((s, t) => s + (t.value ?? 0), 0),
      first: list[0].tradeDate,
      last: list[list.length - 1].tradeDate,
    });
  }

  return streaks.sort((a, b) => b.count - a.count || b.totalValue - a.totalValue).slice(0, limit);
}

export async function latestFilingsTape(limit = 60) {
  return prisma.transaction.findMany({
    where: { isDerivative: false },
    include: { insider: true, company: true, filing: true },
    orderBy: { filingDate: "desc" },
    take: limit,
  });
}

export async function companySentiment(ticker: string, windowDays = 90) {
  const since = daysAgo(windowDays);
  const txs = await prisma.transaction.findMany({
    where: {
      ticker: ticker.toUpperCase(),
      isDerivative: false,
      filingDate: { gte: since },
      tradeType: { in: ["P", "S", "S+OE"] },
    },
  });
  let buyValue = 0;
  let sellValue = 0;
  let buyCount = 0;
  let sellCount = 0;
  const buyers = new Set<string>();
  const sellers = new Set<string>();
  for (const t of txs) {
    if (t.tradeType === "P") {
      buyValue += t.value ?? 0;
      buyCount++;
      buyers.add(t.insiderId);
    } else {
      sellValue += t.value ?? 0;
      sellCount++;
      sellers.add(t.insiderId);
    }
  }
  const total = buyValue + sellValue;
  return {
    windowDays,
    buyValue,
    sellValue,
    netValue: buyValue - sellValue,
    buyCount,
    sellCount,
    uniqueBuyers: buyers.size,
    uniqueSellers: sellers.size,
    score: total > 0 ? ((buyValue - sellValue) / total) * 100 : 0,
  };
}

export { POPULAR_SCREENS } from "./popular-screens";
