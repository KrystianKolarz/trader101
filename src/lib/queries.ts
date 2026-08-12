import { prisma } from "./db";
import { Prisma } from "@prisma/client";

export type ScreenerFilters = {
  tickers?: string[];
  insiderName?: string;
  tradeTypes?: string[];
  title?: string;
  filingFrom?: Date;
  filingTo?: Date;
  tradeFrom?: Date;
  tradeTo?: Date;
  maxFilingDelay?: number;
  minValue?: number;
  maxValue?: number;
  minPrice?: number;
  maxPrice?: number;
  minDeltaOwn?: number;
  maxDeltaOwn?: number;
  sector?: string;
  industry?: string;
  excludeDerivatives?: boolean;
  sort?: "filingDate" | "tradeDate" | "value" | "deltaOwnPct";
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
};

export function buildTransactionWhere(f: ScreenerFilters): Prisma.TransactionWhereInput {
  const where: Prisma.TransactionWhereInput = {};

  if (f.tickers?.length) {
    where.ticker = { in: f.tickers.map((t) => t.toUpperCase()) };
  }
  if (f.insiderName) {
    where.insider = {
      OR: [
        { canonicalName: { contains: f.insiderName } },
        { aliasesJson: { contains: f.insiderName } },
      ],
    };
  }
  if (f.tradeTypes?.length) {
    where.tradeType = { in: f.tradeTypes };
  }
  if (f.title) {
    const titles = f.title.split(",").map((t) => t.trim()).filter(Boolean);
    where.insider = {
      ...(where.insider as object),
      roles: {
        some: {
          OR: titles.map((t) => ({ title: { contains: t } })),
        },
      },
    };
  }
  if (f.filingFrom || f.filingTo) {
    where.filingDate = {
      gte: f.filingFrom,
      lte: f.filingTo,
    };
  }
  if (f.tradeFrom || f.tradeTo) {
    where.tradeDate = {
      gte: f.tradeFrom,
      lte: f.tradeTo,
    };
  }
  if (f.maxFilingDelay != null) {
    where.filingDelayDays = { lte: f.maxFilingDelay };
  }
  if (f.minValue != null || f.maxValue != null) {
    where.value = { gte: f.minValue, lte: f.maxValue };
  }
  if (f.minPrice != null || f.maxPrice != null) {
    where.price = { gte: f.minPrice, lte: f.maxPrice };
  }
  if (f.minDeltaOwn != null || f.maxDeltaOwn != null) {
    where.deltaOwnPct = { gte: f.minDeltaOwn, lte: f.maxDeltaOwn };
  }
  if (f.sector || f.industry) {
    where.company = {
      sector: f.sector ? { contains: f.sector } : undefined,
      industry: f.industry ? { contains: f.industry } : undefined,
    };
  }
  if (f.excludeDerivatives) {
    where.isDerivative = false;
  }
  return where;
}

const txInclude = {
  insider: true,
  company: true,
  filing: true,
} satisfies Prisma.TransactionInclude;

export async function queryTransactions(f: ScreenerFilters) {
  const page = f.page ?? 1;
  const pageSize = Math.min(f.pageSize ?? 50, 200);
  const sort = f.sort ?? "filingDate";
  const order = f.order ?? "desc";
  const where = buildTransactionWhere(f);

  const orderBy: Prisma.TransactionOrderByWithRelationInput =
    sort === "deltaOwnPct"
      ? { deltaOwnPct: order }
      : sort === "value"
        ? { value: order }
        : sort === "tradeDate"
          ? { tradeDate: order }
          : { filingDate: order };

  const [rows, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: txInclude,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.transaction.count({ where }),
  ]);

  return { rows, total, page, pageSize };
}

export async function latestBuys(limit = 25) {
  return prisma.transaction.findMany({
    where: { tradeType: "P", isDerivative: false },
    include: txInclude,
    orderBy: { filingDate: "desc" },
    take: limit,
  });
}

export async function largeSales(limit = 25, minValue = 100_000) {
  return prisma.transaction.findMany({
    where: {
      tradeType: { in: ["S", "S+OE"] },
      value: { gte: minValue },
      isDerivative: false,
    },
    include: txInclude,
    orderBy: { filingDate: "desc" },
    take: limit,
  });
}

/** Cluster buys: 2+ distinct insiders purchasing same ticker within 7 days */
export async function clusterBuys(windowDays = 7, limit = 20) {
  const since = new Date(Date.now() - 120 * 86_400_000);
  const buys = await prisma.transaction.findMany({
    where: {
      tradeType: "P",
      isDerivative: false,
      tradeDate: { gte: since },
    },
    include: txInclude,
    orderBy: { tradeDate: "desc" },
  });

  type Cluster = {
    ticker: string;
    companyName: string;
    windowStart: Date;
    windowEnd: Date;
    insiderCount: number;
    totalValue: number;
    transactions: typeof buys;
  };

  const byTicker = new Map<string, typeof buys>();
  for (const b of buys) {
    const list = byTicker.get(b.ticker) ?? [];
    list.push(b);
    byTicker.set(b.ticker, list);
  }

  const clusters: Cluster[] = [];
  for (const [ticker, list] of byTicker) {
    // sliding: group by proximity
    const sorted = [...list].sort((a, b) => a.tradeDate.getTime() - b.tradeDate.getTime());
    let i = 0;
    while (i < sorted.length) {
      let j = i;
      const start = sorted[i].tradeDate;
      while (
        j + 1 < sorted.length &&
        (sorted[j + 1].tradeDate.getTime() - start.getTime()) / 86_400_000 <= windowDays
      ) {
        j++;
      }
      const window = sorted.slice(i, j + 1);
      const insiders = new Set(window.map((t) => t.insiderId));
      if (insiders.size >= 2) {
        clusters.push({
          ticker,
          companyName: window[0].company.name,
          windowStart: window[0].tradeDate,
          windowEnd: window[window.length - 1].tradeDate,
          insiderCount: insiders.size,
          totalValue: window.reduce((s, t) => s + (t.value ?? 0), 0),
          transactions: window,
        });
      }
      i = j + 1;
    }
  }

  return clusters
    .sort((a, b) => b.windowEnd.getTime() - a.windowEnd.getTime())
    .slice(0, limit);
}

export async function pennyStockBuys(limit = 20, maxPrice = 5) {
  return prisma.transaction.findMany({
    where: {
      tradeType: "P",
      isDerivative: false,
      price: { gt: 0, lte: maxPrice },
    },
    include: txInclude,
    orderBy: { filingDate: "desc" },
    take: limit,
  });
}

export async function getInsiderProfile(id: string) {
  const insider = await prisma.insider.findUnique({
    where: { id },
    include: {
      roles: { include: { company: true } },
      transactions: {
        include: txInclude,
        orderBy: { tradeDate: "desc" },
      },
    },
  });
  if (!insider) return null;

  // Reported ownership per ticker = latest ownedAfter by tradeDate
  const holdingsMap = new Map<
    string,
    { ticker: string; companyName: string; ownedAfter: number; asOf: Date; tradeType: string }
  >();
  const chronological = [...insider.transactions].sort(
    (a, b) => a.tradeDate.getTime() - b.tradeDate.getTime(),
  );
  for (const t of chronological) {
    if (t.ownedAfter == null) continue;
    holdingsMap.set(t.ticker, {
      ticker: t.ticker,
      companyName: t.company.name,
      ownedAfter: t.ownedAfter,
      asOf: t.tradeDate,
      tradeType: t.tradeType,
    });
  }

  const purchases = insider.transactions.filter((t) => t.tradeType === "P");
  const sales = insider.transactions.filter((t) => t.tradeType === "S" || t.tradeType.startsWith("S"));

  const totalBought = purchases.reduce((s, t) => s + (t.value ?? 0), 0);
  const totalSold = sales.reduce((s, t) => s + (t.value ?? 0), 0);

  function winRate(horizon: "1M" | "6M") {
    let wins = 0;
    let counted = 0;
    for (const t of purchases) {
      const perf = JSON.parse(t.perfJson || "{}") as Record<string, number | null>;
      const v = perf[horizon];
      if (v == null) continue;
      counted++;
      if (v > 0) wins++;
    }
    return counted ? { wins, counted, rate: (wins / counted) * 100 } : null;
  }

  return {
    insider,
    holdings: [...holdingsMap.values()].sort((a, b) => b.ownedAfter - a.ownedAfter),
    aggregates: {
      totalBought,
      totalSold,
      purchaseCount: purchases.length,
      saleCount: sales.length,
      winRate1M: winRate("1M"),
      winRate6M: winRate("6M"),
    },
  };
}

export async function searchInsiders(q: string, limit = 20) {
  if (!q.trim()) return [];
  const all = await prisma.insider.findMany({
    include: {
      roles: { include: { company: true }, take: 5 },
      _count: { select: { transactions: true } },
    },
    take: 500,
  });
  const needle = q.toLowerCase();
  const scored = all
    .map((i) => {
      const aliases = JSON.parse(i.aliasesJson || "[]") as string[];
      const hay = [i.canonicalName, ...aliases].join(" ").toLowerCase();
      let score = 0;
      if (hay === needle) score = 100;
      else if (hay.startsWith(needle)) score = 80;
      else if (hay.includes(needle)) score = 50;
      else {
        // fuzzy: all tokens present
        const tokens = needle.split(/\s+/);
        if (tokens.every((t) => hay.includes(t))) score = 30;
      }
      return { insider: i, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored.map((s) => s.insider);
}
