import Link from "next/link";
import { unusualTrades, buyingStreaks } from "@/lib/analytics";
import { formatDate, formatPct, formatUsd, isBuyType } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function UnusualPage() {
  const [unusual, streaks] = await Promise.all([
    unusualTrades(50),
    buyingStreaks(2, 20),
  ]);

  return (
    <div className="fade-up space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Unusual activity</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
          Ranked Form 4 lines by size, ownership change, C-level purchases, and
          filing speed — the kind of “notable trades” filters research sites
          highlight.
        </p>
      </div>

      <section>
        <h2 className="text-sm font-semibold mb-2">Scored unusual trades</h2>
        <div className="panel overflow-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Score</th>
                <th>Filed</th>
                <th>Ticker</th>
                <th>Insider</th>
                <th>Type</th>
                <th className="text-right">Value</th>
                <th className="text-right">ΔOwn</th>
                <th>Signals</th>
              </tr>
            </thead>
            <tbody>
              {unusual.map((u) => (
                <tr key={u.id}>
                  <td className="tabular font-medium">{u.unusualScore}</td>
                  <td className="tabular muted">{formatDate(u.filingDate)}</td>
                  <td>
                    <Link
                      href={`/transaction/${u.id}`}
                      className="text-[var(--accent)] font-medium"
                    >
                      {u.ticker}
                    </Link>
                  </td>
                  <td>
                    <Link
                      href={`/insider/${u.insiderId}`}
                      className="hover:text-[var(--accent)]"
                    >
                      {u.insider.canonicalName}
                    </Link>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        isBuyType(u.tradeType) ? "badge-buy" : "badge-sell"
                      }`}
                    >
                      {u.tradeType}
                    </span>
                  </td>
                  <td
                    className={`tabular text-right ${
                      isBuyType(u.tradeType) ? "buy" : "sell"
                    }`}
                  >
                    {formatUsd(u.value, true)}
                  </td>
                  <td
                    className={`tabular text-right ${
                      (u.deltaOwnPct ?? 0) >= 0 ? "buy" : "sell"
                    }`}
                  >
                    {formatPct(u.deltaOwnPct)}
                  </td>
                  <td className="text-xs muted">{u.reasons.join(" · ")}</td>
                </tr>
              ))}
              {!unusual.length && (
                <tr>
                  <td colSpan={8} className="text-center muted py-8">
                    No unusual trades scored yet — sync more filings.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-2">
          Repeat buying streaks
        </h2>
        <p className="text-xs text-[var(--text-muted)] mb-2">
          Same insider buying the same ticker multiple times in the last year.
        </p>
        <div className="panel overflow-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Insider</th>
                <th>Ticker</th>
                <th>Window</th>
                <th className="text-right">Buys</th>
                <th className="text-right">Total $</th>
              </tr>
            </thead>
            <tbody>
              {streaks.map((s) => (
                <tr key={`${s.insiderId}-${s.ticker}`}>
                  <td>
                    <Link href={`/insider/${s.insiderId}`}>{s.name}</Link>
                  </td>
                  <td>
                    <Link
                      href={`/company/${s.ticker}`}
                      className="text-[var(--accent)]"
                    >
                      {s.ticker}
                    </Link>
                  </td>
                  <td className="tabular muted text-xs">
                    {formatDate(s.first)} → {formatDate(s.last)}
                  </td>
                  <td className="tabular text-right">{s.count}</td>
                  <td className="tabular text-right buy">
                    {formatUsd(s.totalValue, true)}
                  </td>
                </tr>
              ))}
              {!streaks.length && (
                <tr>
                  <td colSpan={5} className="text-center muted py-6">
                    No streaks found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
