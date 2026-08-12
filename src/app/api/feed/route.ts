import { NextResponse } from "next/server";
import {
  clusterBuys,
  largeSales,
  latestBuys,
  pennyStockBuys,
} from "@/lib/queries";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [buys, clusters, sales, pennies, lastSync, counts] = await Promise.all([
    latestBuys(30),
    clusterBuys(7, 15),
    largeSales(30),
    pennyStockBuys(15),
    prisma.syncRun.findFirst({ orderBy: { startedAt: "desc" } }),
    Promise.all([
      prisma.transaction.count(),
      prisma.insider.count(),
      prisma.filing.count(),
      prisma.company.count(),
    ]),
  ]);

  return NextResponse.json({
    buys,
    clusters: clusters.map((c) => ({
      ...c,
      transactions: c.transactions.map((t) => ({
        id: t.id,
        insiderName: t.insider.canonicalName,
        insiderId: t.insiderId,
        tradeDate: t.tradeDate,
        value: t.value,
        qty: t.qty,
        price: t.price,
      })),
    })),
    sales,
    pennies,
    lastSync,
    counts: {
      transactions: counts[0],
      insiders: counts[1],
      filings: counts[2],
      companies: counts[3],
    },
  });
}
