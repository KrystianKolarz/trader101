import Link from "next/link";
import {
  insiderLeaderboard,
  topBuyersSellers,
} from "@/lib/analytics";
import { formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function LeaderboardsPage() {
  const [leaders, buyers, sellers, leadersStrict] = await Promise.all([
    insiderLeaderboard({ windowDays: 365, minPurchases: 1, limit: 40 }),
    topBuyersSellers("buy", 180, 25),
    topBuyersSellers("sell", 180, 25),
    insiderLeaderboard({ windowDays: 365, minPurchases: 2, limit: 20 }),
  ]);

  return (
    <div className="fade-up space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Leaderboards</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
          Rank insiders by post-trade returns (purchases), dollar volume bought or
          sold — similar to “smart money” boards on research platforms. Past
          performance ≠ future results.
        </p>
      </div>

      <section>
        <h2 className="text-sm font-semibold mb-2">
          Best purchase track record (avg 1M return)
        </h2>
        <div className="panel overflow-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Insider</th>
                <th>Tickers</th>
                <th className="text-right">Buys</th>
                <th className="text-right">$ Bought</th>
                <th className="text-right">$ Sold</th>
                <th className="text-right">Win 1M</th>
                <th className="text-right">Win 6M</th>
                <th className="text-right">Avg 1M</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((l, i) => (
                <tr key={l.insiderId}>
                  <td className="tabular muted">{i + 1}</td>
                  <td>
                    <Link
                      href={`/insider/${l.insiderId}`}
                      className="hover:text-[var(--accent)] font-medium"
                    >
                      {l.name}
                    </Link>
                    <div className="text-[10px] muted">
                      {l.titles.slice(0, 2).join(", ")}
                    </div>
                  </td>
                  <td className="text-xs muted">{l.tickers.join(", ")}</td>
                  <td className="tabular text-right">{l.purchaseCount}</td>
                  <td className="tabular text-right buy">
                    {formatUsd(l.totalBought, true)}
                  </td>
                  <td className="tabular text-right sell">
                    {formatUsd(l.totalSold, true)}
                  </td>
                  <td className="tabular text-right">
                    {l.winRate1M != null ? formatPct(l.winRate1M, 0) : "—"}
                    <span className="muted text-[10px] ml-1">
                      ({l.scoredTrades})
                    </span>
                  </td>
                  <td className="tabular text-right">
                    {l.winRate6M != null ? formatPct(l.winRate6M, 0) : "—"}
                  </td>
                  <td
                    className={`tabular text-right font-medium ${
                      (l.avgReturn1M ?? 0) >= 0 ? "buy" : "sell"
                    }`}
                  >
                    {formatPct(l.avgReturn1M)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {!!leadersStrict.length && (
        <section>
          <h2 className="text-sm font-semibold mb-2">
            Qualified (≥2 scored purchases)
          </h2>
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Insider</th>
                  <th className="text-right">Avg 1M</th>
                  <th className="text-right">Win rate</th>
                  <th className="text-right">$ Bought</th>
                </tr>
              </thead>
              <tbody>
                {leadersStrict.map((l) => (
                  <tr key={l.insiderId}>
                    <td>
                      <Link href={`/insider/${l.insiderId}`}>{l.name}</Link>
                    </td>
                    <td
                      className={`tabular text-right ${
                        (l.avgReturn1M ?? 0) >= 0 ? "buy" : "sell"
                      }`}
                    >
                      {formatPct(l.avgReturn1M)}
                    </td>
                    <td className="tabular text-right">
                      {formatPct(l.winRate1M, 0)}
                    </td>
                    <td className="tabular text-right buy">
                      {formatUsd(l.totalBought, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <section>
          <h2 className="text-sm font-semibold mb-2">Largest buyers (180d)</h2>
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Insider</th>
                  <th className="text-right">Trades</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {buyers.map((b) => (
                  <tr key={b.insiderId}>
                    <td>
                      <Link href={`/insider/${b.insiderId}`}>{b.name}</Link>
                      <div className="text-[10px] muted">
                        {b.tickers.join(", ")}
                      </div>
                    </td>
                    <td className="tabular text-right">{b.count}</td>
                    <td className="tabular text-right buy">
                      {formatUsd(b.value, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section>
          <h2 className="text-sm font-semibold mb-2">Largest sellers (180d)</h2>
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Insider</th>
                  <th className="text-right">Trades</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {sellers.map((b) => (
                  <tr key={b.insiderId}>
                    <td>
                      <Link href={`/insider/${b.insiderId}`}>{b.name}</Link>
                      <div className="text-[10px] muted">
                        {b.tickers.join(", ")}
                      </div>
                    </td>
                    <td className="tabular text-right">{b.count}</td>
                    <td className="tabular text-right sell">
                      {formatUsd(b.value, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
