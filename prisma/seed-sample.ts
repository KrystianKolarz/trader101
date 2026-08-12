/**
 * Offline / fallback seed with realistic Form 4-shaped sample data.
 * Used when SEC EDGAR is unreachable; still exercises the full UI.
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";
import { ensureDemoUser, ensureSeedCompanies } from "../src/lib/sec/ingest";
import { transactionHash } from "../src/lib/sec/parse-form4";
import { daysBetween } from "../src/lib/format";

const SAMPLES: {
  ticker: string;
  insider: string;
  title: string;
  tradeType: string;
  tradeDate: string;
  filingDate: string;
  price: number;
  qty: number;
  ownedAfter: number;
  accession: string;
}[] = [
  {
    ticker: "AAPL",
    insider: "Timothy D Cook",
    title: "CEO",
    tradeType: "S",
    tradeDate: "2025-11-10",
    filingDate: "2025-11-12",
    price: 228.5,
    qty: 50000,
    ownedAfter: 3_280_000,
    accession: "0000320193-25-000101",
  },
  {
    ticker: "AAPL",
    insider: "Luca Maestri",
    title: "CFO",
    tradeType: "S",
    tradeDate: "2025-11-08",
    filingDate: "2025-11-10",
    price: 226.2,
    qty: 25000,
    ownedAfter: 180_000,
    accession: "0000320193-25-000102",
  },
  {
    ticker: "META",
    insider: "Mark Zuckerberg",
    title: "CEO",
    tradeType: "S",
    tradeDate: "2025-12-01",
    filingDate: "2025-12-03",
    price: 580.1,
    qty: 100000,
    ownedAfter: 340_000_000,
    accession: "0001326801-25-000201",
  },
  {
    ticker: "META",
    insider: "Susan Li",
    title: "CFO",
    tradeType: "P",
    tradeDate: "2025-10-15",
    filingDate: "2025-10-16",
    price: 540.0,
    qty: 2000,
    ownedAfter: 42000,
    accession: "0001326801-25-000202",
  },
  {
    ticker: "TSLA",
    insider: "Elon Musk",
    title: "CEO",
    tradeType: "P",
    tradeDate: "2025-09-20",
    filingDate: "2025-09-22",
    price: 245.0,
    qty: 10000,
    ownedAfter: 410_000_000,
    accession: "0001318605-25-000301",
  },
  {
    ticker: "TSLA",
    insider: "Robyn Denholm",
    title: "Dir",
    tradeType: "P",
    tradeDate: "2025-09-21",
    filingDate: "2025-09-23",
    price: 248.0,
    qty: 5000,
    ownedAfter: 85000,
    accession: "0001318605-25-000302",
  },
  {
    ticker: "NVDA",
    insider: "Jen Hsun Huang",
    title: "CEO",
    tradeType: "S",
    tradeDate: "2025-12-10",
    filingDate: "2025-12-11",
    price: 135.5,
    qty: 120000,
    ownedAfter: 75_000_000,
    accession: "0001045810-25-000401",
  },
  {
    ticker: "NVDA",
    insider: "Colette Kress",
    title: "CFO",
    tradeType: "P",
    tradeDate: "2025-08-05",
    filingDate: "2025-08-06",
    price: 110.0,
    qty: 8000,
    ownedAfter: 520000,
    accession: "0001045810-25-000402",
  },
  {
    ticker: "AMZN",
    insider: "Andrew R Jassy",
    title: "CEO",
    tradeType: "S",
    tradeDate: "2025-11-20",
    filingDate: "2025-11-21",
    price: 198.0,
    qty: 15000,
    ownedAfter: 2_100_000,
    accession: "0001018724-25-000501",
  },
  {
    ticker: "MSFT",
    insider: "Satya Nadella",
    title: "CEO",
    tradeType: "S",
    tradeDate: "2025-10-28",
    filingDate: "2025-10-29",
    price: 420.0,
    qty: 20000,
    ownedAfter: 1_500_000,
    accession: "0000789019-25-000601",
  },
  {
    ticker: "MSFT",
    insider: "Amy Hood",
    title: "CFO",
    tradeType: "P",
    tradeDate: "2025-07-12",
    filingDate: "2025-07-14",
    price: 450.0,
    qty: 1500,
    ownedAfter: 280000,
    accession: "0000789019-25-000602",
  },
  {
    ticker: "AAPL",
    insider: "Arthur Levinson",
    title: "Dir",
    tradeType: "P",
    tradeDate: "2025-11-09",
    filingDate: "2025-11-10",
    price: 227.0,
    qty: 3000,
    ownedAfter: 1_200_000,
    accession: "0000320193-25-000103",
  },
];

async function main() {
  console.log("Seeding sample Form 4-shaped data…");
  await ensureSeedCompanies();
  await ensureDemoUser();

  for (const s of SAMPLES) {
    const company = await prisma.company.findUniqueOrThrow({
      where: { ticker: s.ticker },
    });
    let insider = await prisma.insider.findFirst({
      where: { canonicalName: s.insider },
    });
    if (!insider) {
      insider = await prisma.insider.create({
        data: { canonicalName: s.insider, aliasesJson: "[]" },
      });
    }
    await prisma.insiderRole.upsert({
      where: {
        insiderId_companyId: { insiderId: insider.id, companyId: company.id },
      },
      create: {
        insiderId: insider.id,
        companyId: company.id,
        title: s.title,
        isOfficer: ["CEO", "CFO"].includes(s.title),
        isDirector: s.title === "Dir",
      },
      update: { title: s.title },
    });

    const tradeDate = new Date(s.tradeDate + "T00:00:00.000Z");
    const filingDate = new Date(s.filingDate + "T20:00:00.000Z");
    const filing = await prisma.filing.upsert({
      where: { accessionNo: s.accession },
      create: {
        accessionNo: s.accession,
        formType: "4",
        filedAt: filingDate,
        url: `https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=${company.cik}&type=4`,
        insiderId: insider.id,
        issuerCik: company.cik,
      },
      update: {},
    });

    const ownedBefore =
      s.tradeType === "P" ? s.ownedAfter - s.qty : s.ownedAfter + s.qty;
    const deltaOwnPct =
      ownedBefore !== 0
        ? ((s.ownedAfter - ownedBefore) / Math.abs(ownedBefore)) * 100
        : null;
    const value = s.price * s.qty;
    const hash = transactionHash({
      accessionNo: s.accession,
      lineIndex: 0,
      tradeType: s.tradeType,
      tradeDate: s.tradeDate,
      qty: s.qty,
      price: s.price,
      isDerivative: false,
    });

    // Fake performance for UI
    const perf =
      s.tradeType === "P"
        ? { "1D": 0.4, "1W": 1.8, "1M": 4.2, "6M": null }
        : { "1D": -0.2, "1W": 0.5, "1M": 2.1, "6M": null };

    await prisma.transaction.upsert({
      where: { transactionHash: hash },
      create: {
        transactionHash: hash,
        filingId: filing.id,
        insiderId: insider.id,
        companyId: company.id,
        ticker: s.ticker,
        tradeDate,
        filingDate,
        filingDelayDays: daysBetween(tradeDate, filingDate),
        tradeType: s.tradeType,
        tradeTypeLabel: s.tradeType === "P" ? "Purchase" : "Sale",
        price: s.price,
        qty: s.qty,
        value,
        ownedAfter: s.ownedAfter,
        ownedBefore,
        deltaOwnPct,
        isDerivative: false,
        perfJson: JSON.stringify(perf),
      },
      update: {
        value,
        ownedAfter: s.ownedAfter,
        perfJson: JSON.stringify(perf),
      },
    });
  }

  const n = await prisma.transaction.count();
  console.log(`Sample seed complete: ${n} transactions`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
