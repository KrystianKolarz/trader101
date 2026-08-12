import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ ticker: string }> },
) {
  const { ticker: raw } = await ctx.params;
  const ticker = raw.toUpperCase();
  const company = await prisma.company.findUnique({
    where: { ticker },
    include: {
      roles: { include: { insider: true } },
      transactions: {
        include: { insider: true, filing: true },
        orderBy: { filingDate: "desc" },
        take: 100,
      },
    },
  });
  if (!company) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // ownership changes: latest ownedAfter per insider
  const ownership = new Map<
    string,
    { insiderId: string; name: string; ownedAfter: number; asOf: Date }
  >();
  const chrono = [...company.transactions].sort(
    (a, b) => a.tradeDate.getTime() - b.tradeDate.getTime(),
  );
  for (const t of chrono) {
    if (t.ownedAfter == null) continue;
    ownership.set(t.insiderId, {
      insiderId: t.insiderId,
      name: t.insider.canonicalName,
      ownedAfter: t.ownedAfter,
      asOf: t.tradeDate,
    });
  }

  return NextResponse.json({
    company,
    ownership: [...ownership.values()].sort((a, b) => b.ownedAfter - a.ownedAfter),
  });
}
