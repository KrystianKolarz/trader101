import { prisma } from "../db";
import {
  downloadText,
  fetchCompanySubmissions,
  resolveForm4XmlUrl,
  SEED_UNIVERSE,
  type SecSubmissionFiling,
} from "./client";
import {
  accessionToUrls,
  filingDelayDays,
  parseForm4Xml,
  transactionHash,
} from "./parse-form4";
import { nameKey } from "../insider";
import { computePerformance, fetchYahooDailyBars } from "../prices/yahoo";

async function findOrCreateInsider(name: string, aliasExtra?: string[]) {
  const key = nameKey(name);
  const all = await prisma.insider.findMany();
  const existing = all.find((i) => {
    const aliases = JSON.parse(i.aliasesJson || "[]") as string[];
    const keys = [nameKey(i.canonicalName), ...aliases.map(nameKey)];
    return keys.includes(key);
  });
  if (existing) {
    const aliases = JSON.parse(existing.aliasesJson || "[]") as string[];
    const toAdd = [name, ...(aliasExtra ?? [])].filter(
      (a) => !aliases.map(nameKey).includes(nameKey(a)) && nameKey(a) !== nameKey(existing.canonicalName),
    );
    if (toAdd.length) {
      return prisma.insider.update({
        where: { id: existing.id },
        data: { aliasesJson: JSON.stringify([...aliases, ...toAdd]) },
      });
    }
    return existing;
  }
  return prisma.insider.create({
    data: {
      canonicalName: name,
      aliasesJson: JSON.stringify(aliasExtra ?? []),
    },
  });
}

export async function upsertParsedFiling(
  xml: string,
  meta: {
    accessionNo: string;
    filedAt: Date;
    formType?: string;
    xmlUrl?: string;
    companyId: string;
    ticker: string;
  },
) {
  const parsed = parseForm4Xml(xml, {
    accessionNo: meta.accessionNo,
    filedAt: meta.filedAt,
    xmlUrl: meta.xmlUrl,
  });

  const insider = await findOrCreateInsider(parsed.reportingOwner.name);
  const urls = accessionToUrls(meta.accessionNo, parsed.issuer.cik);

  // Amendment: mark related txs
  const filing = await prisma.filing.upsert({
    where: { accessionNo: meta.accessionNo },
    create: {
      accessionNo: meta.accessionNo,
      formType: parsed.formType || meta.formType || "4",
      filedAt: meta.filedAt,
      url: urls.indexUrl,
      xmlUrl: meta.xmlUrl,
      isAmendment: parsed.isAmendment,
      reportingCik: parsed.reportingOwner.cik,
      issuerCik: parsed.issuer.cik,
      insiderId: insider.id,
    },
    update: {
      filedAt: meta.filedAt,
      xmlUrl: meta.xmlUrl,
      isAmendment: parsed.isAmendment,
      insiderId: insider.id,
    },
  });

  await prisma.insiderRole.upsert({
    where: {
      insiderId_companyId: {
        insiderId: insider.id,
        companyId: meta.companyId,
      },
    },
    create: {
      insiderId: insider.id,
      companyId: meta.companyId,
      title: parsed.reportingOwner.titleAbbrev,
      isDirector: parsed.reportingOwner.isDirector,
      isOfficer: parsed.reportingOwner.isOfficer,
      isTenPercentOwner: parsed.reportingOwner.isTenPercentOwner,
      isOther: parsed.reportingOwner.isOther,
    },
    update: {
      title: parsed.reportingOwner.titleAbbrev,
      isDirector: parsed.reportingOwner.isDirector,
      isOfficer: parsed.reportingOwner.isOfficer,
      isTenPercentOwner: parsed.reportingOwner.isTenPercentOwner,
    },
  });

  let upserted = 0;
  const tradeDates = new Set(
    parsed.transactions.map((t) => t.tradeDate.toISOString().slice(0, 10)),
  );
  const isMultiDay = tradeDates.size > 1;

  for (const line of parsed.transactions) {
    const hash = transactionHash({
      accessionNo: meta.accessionNo,
      lineIndex: line.lineIndex,
      tradeType: line.tradeType,
      tradeDate: line.tradeDate.toISOString().slice(0, 10),
      qty: line.qty,
      price: line.price,
      isDerivative: line.isDerivative,
    });

    await prisma.transaction.upsert({
      where: { transactionHash: hash },
      create: {
        transactionHash: hash,
        filingId: filing.id,
        insiderId: insider.id,
        companyId: meta.companyId,
        ticker: meta.ticker,
        tradeDate: line.tradeDate,
        filingDate: meta.filedAt,
        filingDelayDays: filingDelayDays(line.tradeDate, meta.filedAt),
        tradeType: line.tradeType,
        tradeTypeLabel: line.tradeTypeLabel,
        price: line.price,
        qty: line.qty,
        value: line.value,
        ownedAfter: line.ownedAfter,
        ownedBefore: line.ownedBefore,
        deltaOwnPct: line.deltaOwnPct,
        isDerivative: line.isDerivative,
        isAmended: parsed.isAmendment,
        isMultiDay,
        securityTitle: line.securityTitle,
        notes: line.notes,
      },
      update: {
        price: line.price,
        qty: line.qty,
        value: line.value,
        ownedAfter: line.ownedAfter,
        ownedBefore: line.ownedBefore,
        deltaOwnPct: line.deltaOwnPct,
        isAmended: parsed.isAmendment,
        isMultiDay,
        tradeTypeLabel: line.tradeTypeLabel,
      },
    });
    upserted++;
  }

  return { filing, upserted, insiderId: insider.id };
}

export async function ingestCompanyFilings(
  company: { id: string; ticker: string; cik: string },
  limit = 25,
): Promise<{ filingsSeen: number; txUpserted: number }> {
  const { filings } = await fetchCompanySubmissions(company.cik);
  const slice = filings.slice(0, limit);
  let txUpserted = 0;

  for (const f of slice) {
    try {
      await ingestOneFiling(company, f);
      // count after
      const count = await prisma.transaction.count({
        where: { filing: { accessionNo: f.accessionNumber } },
      });
      txUpserted += count;
    } catch (e) {
      console.warn(`Skip ${f.accessionNumber}:`, (e as Error).message);
    }
  }
  return { filingsSeen: slice.length, txUpserted };
}

export async function ingestOneFiling(
  company: { id: string; ticker: string; cik: string },
  f: SecSubmissionFiling,
) {
  const existing = await prisma.filing.findUnique({
    where: { accessionNo: f.accessionNumber },
  });
  if (existing && !f.form.includes("/A")) {
    // already have non-amendment — skip re-download unless empty txs
    const n = await prisma.transaction.count({ where: { filingId: existing.id } });
    if (n > 0) return;
  }

  const xmlUrl = await resolveForm4XmlUrl(
    company.cik,
    f.accessionNumber,
    f.primaryDocument,
  );
  if (!xmlUrl) throw new Error("No XML URL");
  const xml = await downloadText(xmlUrl);
  // Ownership XML documents start with <?xml or <ownershipDocument
  if (!xml.includes("ownershipDocument") && !xml.includes("nonDerivative")) {
    throw new Error("Not an ownership XML");
  }

  await upsertParsedFiling(xml, {
    accessionNo: f.accessionNumber,
    filedAt: new Date(f.filingDate + "T20:00:00.000Z"),
    formType: f.form,
    xmlUrl,
    companyId: company.id,
    ticker: company.ticker,
  });
}

export async function enrichTransactionPerformance(limit = 200) {
  const txs = await prisma.transaction.findMany({
    where: { OR: [{ perfJson: null }, { perfJson: "{}" }] },
    orderBy: { tradeDate: "desc" },
    take: limit,
  });

  const byTicker = new Map<string, typeof txs>();
  for (const t of txs) {
    const list = byTicker.get(t.ticker) ?? [];
    list.push(t);
    byTicker.set(t.ticker, list);
  }

  for (const [ticker, list] of byTicker) {
    const minDate = list.reduce(
      (a, b) => (a < b.tradeDate ? a : b.tradeDate),
      list[0].tradeDate,
    );
    const from = new Date(minDate.getTime() - 5 * 86_400_000);
    let bars;
    try {
      bars = await fetchYahooDailyBars(ticker, from, new Date());
    } catch (e) {
      console.warn(`Prices ${ticker}:`, (e as Error).message);
      continue;
    }

    const company = await prisma.company.findFirst({ where: { ticker } });
    if (company) {
      for (const b of bars) {
        const day = new Date(
          Date.UTC(b.date.getUTCFullYear(), b.date.getUTCMonth(), b.date.getUTCDate()),
        );
        await prisma.priceBar.upsert({
          where: { ticker_date: { ticker, date: day } },
          create: {
            companyId: company.id,
            ticker,
            date: day,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
            volume: b.volume,
          },
          update: { close: b.close, open: b.open, high: b.high, low: b.low },
        });
      }
    }

    for (const t of list) {
      const perf = computePerformance(bars, t.tradeDate);
      await prisma.transaction.update({
        where: { id: t.id },
        data: { perfJson: JSON.stringify(perf) },
      });
    }
  }
}

export async function ensureSeedCompanies() {
  for (const c of SEED_UNIVERSE) {
    await prisma.company.upsert({
      where: { ticker: c.ticker },
      create: {
        ticker: c.ticker,
        name: c.name,
        cik: c.cik,
        sector: c.sector,
        industry: c.industry,
      },
      update: {
        name: c.name,
        cik: c.cik,
        sector: c.sector,
        industry: c.industry,
      },
    });
  }
}

export async function ensureDemoUser() {
  return prisma.user.upsert({
    where: { email: process.env.DEMO_USER_EMAIL || "demo@shorly.app" },
    create: {
      email: process.env.DEMO_USER_EMAIL || "demo@shorly.app",
      name: "Demo Analyst",
    },
    update: {},
  });
}

export async function runFullSync(opts?: { perCompany?: number }) {
  const run = await prisma.syncRun.create({ data: { status: "running" } });
  try {
    await ensureSeedCompanies();
    await ensureDemoUser();
    const companies = await prisma.company.findMany({
      where: { cik: { not: null } },
    });
    let filingsSeen = 0;
    let txUpserted = 0;
    for (const c of companies) {
      if (!c.cik) continue;
      console.log(`Ingesting ${c.ticker}…`);
      const r = await ingestCompanyFilings(
        { id: c.id, ticker: c.ticker, cik: c.cik },
        opts?.perCompany ?? 20,
      );
      filingsSeen += r.filingsSeen;
      txUpserted += r.txUpserted;
    }
    console.log("Enriching performance…");
    await enrichTransactionPerformance(300);
    await evaluateWatchAlerts();
    await prisma.syncRun.update({
      where: { id: run.id },
      data: {
        status: "ok",
        finishedAt: new Date(),
        filingsSeen,
        txUpserted,
      },
    });
    return { filingsSeen, txUpserted };
  } catch (e) {
    await prisma.syncRun.update({
      where: { id: run.id },
      data: {
        status: "error",
        finishedAt: new Date(),
        error: (e as Error).message,
      },
    });
    throw e;
  }
}

/** Create in-app alerts for person watches when new Form 4 appears, etc. */
export async function evaluateWatchAlerts() {
  const watches = await prisma.watch.findMany({
    include: { user: true, insider: true, company: true, transaction: true },
  });

  for (const w of watches) {
    const rules = JSON.parse(w.rulesJson || "{}") as {
      minBuyValue?: number;
      maxFilingDelayDays?: number;
      priceMovePct?: number;
      afterDays?: number;
    };

    if (w.type === "person" && w.insiderId) {
      const recent = await prisma.transaction.findMany({
        where: {
          insiderId: w.insiderId,
          filingDate: { gte: new Date(Date.now() - 3 * 86_400_000) },
        },
        include: { company: true },
        orderBy: { filingDate: "desc" },
        take: 5,
      });
      for (const t of recent) {
        if (rules.minBuyValue && (t.tradeType !== "P" || (t.value ?? 0) < rules.minBuyValue)) {
          continue;
        }
        if (
          rules.maxFilingDelayDays != null &&
          t.filingDelayDays > rules.maxFilingDelayDays
        ) {
          continue;
        }
        const title = `New Form 4: ${w.insider?.canonicalName} — ${t.tradeType} ${t.ticker}`;
        const exists = await prisma.alert.findFirst({
          where: {
            userId: w.userId,
            watchId: w.id,
            title,
          },
        });
        if (!exists) {
          await prisma.alert.create({
            data: {
              userId: w.userId,
              watchId: w.id,
              title,
              body: `${t.tradeTypeLabel} of ${t.qty} shares @ ${t.price ?? "n/a"} on ${t.tradeDate.toISOString().slice(0, 10)}. Value ${t.value ?? "n/a"}.`,
              payloadJson: JSON.stringify({ transactionId: t.id }),
            },
          });
        }
      }
    }

    if (w.type === "transaction" && w.transactionId) {
      const t = await prisma.transaction.findUnique({
        where: { id: w.transactionId },
      });
      if (!t) continue;
      const perf = JSON.parse(t.perfJson || "{}") as Record<string, number | null>;
      const move = perf["1M"] ?? perf["1W"] ?? perf["1D"];
      if (rules.priceMovePct != null && move != null && Math.abs(move) >= rules.priceMovePct) {
        const title = `Price move on watched trade ${t.ticker}`;
        const exists = await prisma.alert.findFirst({
          where: { userId: w.userId, watchId: w.id, title },
        });
        if (!exists) {
          await prisma.alert.create({
            data: {
              userId: w.userId,
              watchId: w.id,
              title,
              body: `${t.ticker} moved ${move.toFixed(1)}% since trade date ${t.tradeDate.toISOString().slice(0, 10)} (threshold ±${rules.priceMovePct}%).`,
              payloadJson: JSON.stringify({ transactionId: t.id, move }),
            },
          });
        }
      }
    }

    if (w.type === "ticker" && w.companyId) {
      const buys = await prisma.transaction.findMany({
        where: {
          companyId: w.companyId,
          tradeType: "P",
          filingDate: { gte: new Date(Date.now() - 3 * 86_400_000) },
          value: rules.minBuyValue ? { gte: rules.minBuyValue } : undefined,
        },
        include: { insider: true },
        take: 10,
      });
      for (const t of buys) {
        const title = `Buy alert: ${t.ticker} — ${t.insider.canonicalName}`;
        const exists = await prisma.alert.findFirst({
          where: { userId: w.userId, watchId: w.id, title },
        });
        if (!exists) {
          await prisma.alert.create({
            data: {
              userId: w.userId,
              watchId: w.id,
              title,
              body: `Purchase value $${(t.value ?? 0).toLocaleString()} filed ${t.filingDate.toISOString().slice(0, 10)}.`,
              payloadJson: JSON.stringify({ transactionId: t.id }),
            },
          });
        }
      }
    }
  }
}
