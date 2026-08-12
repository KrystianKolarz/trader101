import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { TransactionTable } from "@/components/TransactionTable";
import { WatchButton } from "@/components/WatchButton";
import { formatDate, formatQty, formatUsd } from "@/lib/format";
import { clusterBuys } from "@/lib/queries";
import { companySentiment } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export default async function CompanyPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  const { ticker: raw } = await params;
  const ticker = raw.toUpperCase();
  const company = await prisma.company.findUnique({
    where: { ticker },
    include: {
      roles: { include: { insider: true } },
      transactions: {
        include: { insider: true, company: true, filing: true },
        orderBy: { filingDate: "desc" },
        take: 80,
      },
    },
  });
  if (!company) notFound();

  const ownership = new Map<
    string,
    { insiderId: string; name: string; ownedAfter: number; asOf: Date; title?: string }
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

  const clusters = (await clusterBuys(7, 50)).filter((c) => c.ticker === ticker);
  const sentiment = await companySentiment(ticker, 90);

  return (
    <div className="fade-up">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-xs text-[var(--text-muted)] mb-1">
            {company.sector}
            {company.industry ? ` · ${company.industry}` : ""}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            <span className="text-[var(--accent)]">{company.ticker}</span>{" "}
            {company.name}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Insider activity & reported ownership changes from Form 4.
          </p>
        </div>
        <WatchButton
          type="ticker"
          companyId={company.id}
          label={company.ticker}
          rules={{ minBuyValue: 50000 }}
        />
      </div>

      <section className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
        <div className="panel p-3">
          <div className="label">90d sentiment</div>
          <div
            className={`tabular text-lg ${
              sentiment.score >= 0 ? "buy" : "sell"
            }`}
          >
            {sentiment.score >= 0 ? "+" : ""}
            {sentiment.score.toFixed(0)}
          </div>
          <div className="text-[10px] muted">net / total $ flow</div>
        </div>
        <div className="panel p-3">
          <div className="label">90d buys</div>
          <div className="tabular buy text-lg">
            {formatUsd(sentiment.buyValue, true)}
          </div>
          <div className="text-[10px] muted">
            {sentiment.buyCount} txs · {sentiment.uniqueBuyers} buyers
          </div>
        </div>
        <div className="panel p-3">
          <div className="label">90d sales</div>
          <div className="tabular sell text-lg">
            {formatUsd(sentiment.sellValue, true)}
          </div>
          <div className="text-[10px] muted">
            {sentiment.sellCount} txs · {sentiment.uniqueSellers} sellers
          </div>
        </div>
        <div className="panel p-3">
          <div className="label">90d net</div>
          <div
            className={`tabular text-lg ${
              sentiment.netValue >= 0 ? "buy" : "sell"
            }`}
          >
            {formatUsd(sentiment.netValue, true)}
          </div>
        </div>
        <div className="panel p-3">
          <div className="label">Quick screens</div>
          <div className="flex flex-col gap-1 mt-1">
            <Link
              href={`/screener?tickers=${ticker}&types=P&noDeriv=1`}
              className="text-xs text-[var(--accent)]"
            >
              Buys only →
            </Link>
            <Link
              href={`/screener?tickers=${ticker}&types=S&noDeriv=1`}
              className="text-xs text-[var(--accent)]"
            >
              Sales only →
            </Link>
          </div>
        </div>
      </section>

      <section className="mb-8">
        <h2 className="text-sm font-semibold mb-2">Insiders</h2>
        <div className="panel overflow-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Title</th>
                <th className="text-right">Reported shares</th>
                <th>As of</th>
              </tr>
            </thead>
            <tbody>
              {company.roles.map((r) => {
                const o = ownership.get(r.insiderId);
                return (
                  <tr key={r.id}>
                    <td>
                      <Link
                        href={`/insider/${r.insiderId}`}
                        className="hover:text-[var(--accent)]"
                      >
                        {r.insider.canonicalName}
                      </Link>
                    </td>
                    <td className="muted">{r.title}</td>
                    <td className="tabular text-right">
                      {o ? formatQty(o.ownedAfter) : "—"}
                    </td>
                    <td className="tabular muted">
                      {o ? formatDate(o.asOf) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {!!clusters.length && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold mb-2">Cluster activity</h2>
          <div className="panel p-4 text-sm">
            {clusters.map((c) => (
              <div key={c.windowStart.toISOString()} className="mb-2">
                <span className="buy font-medium">
                  {formatUsd(c.totalValue, true)}
                </span>{" "}
                across {c.insiderCount} insiders ·{" "}
                <span className="muted tabular">
                  {formatDate(c.windowStart)} → {formatDate(c.windowEnd)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold mb-3">Recent transactions</h2>
        <TransactionTable rows={company.transactions as never} />
      </section>
    </div>
  );
}
