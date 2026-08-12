import Link from "next/link";
import { notFound } from "next/navigation";
import { getInsiderProfile } from "@/lib/queries";
import { WatchButton } from "@/components/WatchButton";
import { TransactionTable } from "@/components/TransactionTable";
import { formatDate, formatPct, formatQty, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function InsiderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getInsiderProfile(id);
  if (!profile) notFound();

  const { insider, holdings, aggregates } = profile;
  const companies = [
    ...new Map(
      insider.roles.map((r) => [r.company.ticker, r]),
    ).values(),
  ];

  return (
    <div className="fade-up">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-xs text-[var(--text-muted)] mb-1">Insider profile</div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {insider.canonicalName}
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            {companies.map((r) => r.title).filter(Boolean).slice(0, 3).join(" · ") ||
              "Reporting person"}
            {companies.length
              ? ` · ${companies.map((r) => r.company.ticker).join(", ")}`
              : ""}
          </p>
        </div>
        <WatchButton
          type="person"
          insiderId={insider.id}
          label={insider.canonicalName}
          rules={{ minBuyValue: 25000 }}
        />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="panel p-3">
          <div className="label">Total bought $</div>
          <div className="tabular buy text-lg">{formatUsd(aggregates.totalBought, true)}</div>
          <div className="text-[11px] muted">{aggregates.purchaseCount} purchases</div>
        </div>
        <div className="panel p-3">
          <div className="label">Total sold $</div>
          <div className="tabular sell text-lg">{formatUsd(aggregates.totalSold, true)}</div>
          <div className="text-[11px] muted">{aggregates.saleCount} sales</div>
        </div>
        <div className="panel p-3">
          <div className="label">Win rate 1M</div>
          <div className="tabular text-lg">
            {aggregates.winRate1M
              ? formatPct(aggregates.winRate1M.rate, 0)
              : "—"}
          </div>
          <div className="text-[11px] muted">
            {aggregates.winRate1M
              ? `${aggregates.winRate1M.wins}/${aggregates.winRate1M.counted} purchases`
              : "insufficient data"}
          </div>
        </div>
        <div className="panel p-3">
          <div className="label">Win rate 6M</div>
          <div className="tabular text-lg">
            {aggregates.winRate6M
              ? formatPct(aggregates.winRate6M.rate, 0)
              : "—"}
          </div>
          <div className="text-[11px] muted">
            {aggregates.winRate6M
              ? `${aggregates.winRate6M.wins}/${aggregates.winRate6M.counted} purchases`
              : "insufficient data"}
          </div>
        </div>
      </div>

      <section className="mb-8">
        <h2 className="text-sm font-semibold mb-1">Reported ownership by ticker</h2>
        <p className="text-xs text-[var(--text-muted)] mb-3">
          Reconstructed from the latest Form 4 &quot;shares owned following
          transaction&quot; — not a full brokerage portfolio.
        </p>
        {!holdings.length ? (
          <div className="panel p-4 text-sm muted">No ownership figures reported.</div>
        ) : (
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Company</th>
                  <th className="text-right">Reported shares</th>
                  <th>As of</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((h) => (
                  <tr key={h.ticker}>
                    <td>
                      <Link
                        href={`/company/${h.ticker}`}
                        className="text-[var(--accent)] font-medium"
                      >
                        {h.ticker}
                      </Link>
                    </td>
                    <td>{h.companyName}</td>
                    <td className="tabular text-right">{formatQty(h.ownedAfter)}</td>
                    <td className="tabular muted">{formatDate(h.asOf)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-8">
        <h2 className="text-sm font-semibold mb-1">Roles / companies</h2>
        <div className="flex flex-wrap gap-2 mt-2">
          {companies.map((r) => (
            <Link
              key={r.id}
              href={`/company/${r.company.ticker}`}
              className="panel px-3 py-2 text-sm hover:border-[var(--accent)]"
            >
              <span className="text-[var(--accent)] font-medium">
                {r.company.ticker}
              </span>{" "}
              <span className="muted">{r.title}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-3">Transaction timeline</h2>
        <TransactionTable rows={insider.transactions as never} />
      </section>
    </div>
  );
}
