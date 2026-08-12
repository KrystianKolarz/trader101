import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentPrice } from "@/lib/prices/yahoo";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const tx = await prisma.transaction.findUnique({
    where: { id },
    include: {
      insider: { include: { roles: { include: { company: true } } } },
      company: true,
      filing: true,
    },
  });
  if (!tx) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const related = await prisma.transaction.findMany({
    where: {
      insiderId: tx.insiderId,
      ticker: tx.ticker,
      id: { not: tx.id },
    },
    orderBy: { tradeDate: "desc" },
    take: 20,
    include: { filing: true },
  });

  const from = new Date(tx.tradeDate.getTime() - 7 * 86_400_000);
  const bars = await prisma.priceBar.findMany({
    where: { ticker: tx.ticker, date: { gte: from } },
    orderBy: { date: "asc" },
  });

  let currentPrice: number | null = bars[bars.length - 1]?.close ?? null;
  if (!currentPrice) {
    currentPrice = await getCurrentPrice(tx.ticker);
  }

  let pnl: { unrealized: number; pct: number } | null = null;
  if (tx.tradeType === "P" && tx.price != null && currentPrice != null) {
    const unrealized = (currentPrice - tx.price) * tx.qty;
    const pct = ((currentPrice - tx.price) / tx.price) * 100;
    pnl = { unrealized, pct };
  }

  const perf = JSON.parse(tx.perfJson || "{}");

  return NextResponse.json({
    transaction: tx,
    related,
    bars,
    currentPrice,
    pnl,
    perf,
  });
}
