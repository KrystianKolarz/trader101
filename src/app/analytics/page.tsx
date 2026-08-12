import Link from "next/link";
import {
  buyingStreaks,
  insiderLeaderboard,
  latestFilingsTape,
  marketOverview,
  sectorHeatmap,
  tickerSentiments,
  topBuyersSellers,
  unusualTrades,
} from "@/lib/analytics";
import { POPULAR_SCREENS } from "@/lib/popular-screens";
import { formatDate, formatPct, formatUsd } from "@/lib/format";

export const dynamic = "force-dynamic";

function ScoreBar({ score }: { score: number }) {
  const clamped = Math.max(-100, Math.min(100, score));
  const pct = (clamped + 100) / 2;
  return (
    <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden w-24">
      <div
        className="h-full rounded-full"
        style={{
          width: `${pct}%`,
          background:
            clamped >= 0 ? "var(--buy)" : "var(--sell)",
        }}
      />
    </div>
  );
}

export default async function AnalyticsPage() {
  const [
    o30,
    o90,
    sentiments,
    sectors,
    leaders,
    topBuyers,
    topSellers,
    unusual,
    streaks,
    tape,
  ] = await Promise.all([
    marketOverview(30),
    marketOverview(90),
    tickerSentiments(90, 20),
    sectorHeatmap(90),
    insiderLeaderboard({ windowDays: 365, minPurchases: 1, limit: 15 }),
    topBuyersSellers("buy", 90, 10),
    topBuyersSellers("sell", 90, 10),
    unusualTrades(15),
    buyingStreaks(2, 10),
    latestFilingsTape(25),
  ]);

  return (
    <div className="fade-up space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1 max-w-2xl">
          Market-level insider flow, ticker sentiment, leaderboards and unusual
          activity — patterns popular on OpenInsider-style research terminals.
        </p>
      </div>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ["30d net flow", formatUsd(o30.netValue, true), o30.netValue >= 0 ? "buy" : "sell"],
          ["30d buys", `${formatUsd(o30.buyValue, true)} · ${o30.buyCount}`, "buy"],
          ["30d sales", `${formatUsd(o30.sellValue, true)} · ${o30.sellCount}`, "sell"],
          ["Late filings (>2d)", String(o30.lateFilings), ""],
          ["90d net flow", formatUsd(o90.netValue, true), o90.netValue >= 0 ? "buy" : "sell"],
          ["90d buy/sell $", o90.sellValue ? (o90.buyValue / o90.sellValue).toFixed(2) : "—", ""],
          ["90d purchases", String(o90.buyCount), "buy"],
          ["90d sales", String(o90.sellCount), "sell"],
        ].map(([label, value, tone]) => (
          <div key={label as string} className="panel p-3">
            <div className="label">{label as string}</div>
            <div className={`tabular text-lg ${tone}`}>{value as string}</div>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-sm font-semibold mb-2">Popular screens</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {POPULAR_SCREENS.map((s) => (
            <Link
              key={s.id}
              href={s.href}
              className="panel p-3 hover:border-[var(--accent)] transition-colors"
            >
              <div className="text-sm font-medium">{s.name}</div>
              <div className="text-xs text-[var(--text-muted)] mt-0.5">
                {s.description}
              </div>
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-3 text-xs">
          <Link href="/leaderboards" className="btn">
            Leaderboards →
          </Link>
          <Link href="/unusual" className="btn">
            Unusual trades →
          </Link>
          <Link href="/screener" className="btn">
            Full screener →
          </Link>
        </div>
      </section>

      <div className="grid lg:grid-cols-2 gap-6">
        <section>
          <h2 className="text-sm font-semibold mb-2">
            Ticker sentiment (90d net $)
          </h2>
          <div className="panel overflow-auto max-h-[420px]">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th className="text-right">Buys</th>
                  <th className="text-right">Sales</th>
                  <th className="text-right">Net</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {sentiments.map((s) => (
                  <tr key={s.ticker}>
                    <td>
                      <Link
                        href={`/company/${s.ticker}`}
                        className="text-[var(--accent)] font-medium"
                      >
                        {s.ticker}
                      </Link>
                    </td>
                    <td className="tabular text-right buy">
                      {formatUsd(s.buyValue, true)}
                    </td>
                    <td className="tabular text-right sell">
                      {formatUsd(s.sellValue, true)}
                    </td>
                    <td
                      className={`tabular text-right font-medium ${
                        s.netValue >= 0 ? "buy" : "sell"
                      }`}
                    >
                      {formatUsd(s.netValue, true)}
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <ScoreBar score={s.score} />
                        <span className="tabular text-xs muted">
                          {formatPct(s.score, 0)}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold mb-2">Sector heatmap (90d)</h2>
          <div className="panel overflow-auto max-h-[420px]">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Sector</th>
                  <th className="text-right">Buy $</th>
                  <th className="text-right">Sell $</th>
                  <th className="text-right">Net</th>
                  <th className="text-right">Tickers</th>
                </tr>
              </thead>
              <tbody>
                {sectors.map((s) => (
                  <tr key={s.sector}>
                    <td>
                      <Link
                        href={`/screener?sector=${encodeURIComponent(s.sector)}`}
                        className="hover:text-[var(--accent)]"
                      >
                        {s.sector}
                      </Link>
                    </td>
                    <td className="tabular text-right buy">
                      {formatUsd(s.buyValue, true)}
                    </td>
                    <td className="tabular text-right sell">
                      {formatUsd(s.sellValue, true)}
                    </td>
                    <td
                      className={`tabular text-right ${
                        s.netValue >= 0 ? "buy" : "sell"
                      }`}
                    >
                      {formatUsd(s.netValue, true)}
                    </td>
                    <td className="tabular text-right muted">{s.tickers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section>
          <h2 className="text-sm font-semibold mb-2">Top buyers (90d $)</h2>
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Insider</th>
                  <th>Tickers</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {topBuyers.map((b) => (
                  <tr key={b.insiderId}>
                    <td>
                      <Link
                        href={`/insider/${b.insiderId}`}
                        className="hover:text-[var(--accent)]"
                      >
                        {b.name}
                      </Link>
                    </td>
                    <td className="muted text-xs">{b.tickers.join(", ")}</td>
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
          <h2 className="text-sm font-semibold mb-2">Top sellers (90d $)</h2>
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Insider</th>
                  <th>Tickers</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {topSellers.map((b) => (
                  <tr key={b.insiderId}>
                    <td>
                      <Link
                        href={`/insider/${b.insiderId}`}
                        className="hover:text-[var(--accent)]"
                      >
                        {b.name}
                      </Link>
                    </td>
                    <td className="muted text-xs">{b.tickers.join(", ")}</td>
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

      <section>
        <div className="flex items-end justify-between mb-2">
          <h2 className="text-sm font-semibold">
            Smart-money leaderboard (avg 1M return on purchases)
          </h2>
          <Link href="/leaderboards" className="text-xs text-[var(--accent)]">
            Full board →
          </Link>
        </div>
        <div className="panel overflow-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Insider</th>
                <th>Role / tickers</th>
                <th className="text-right">Bought</th>
                <th className="text-right">Win 1M</th>
                <th className="text-right">Avg 1M</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((l) => (
                <tr key={l.insiderId}>
                  <td>
                    <Link
                      href={`/insider/${l.insiderId}`}
                      className="hover:text-[var(--accent)]"
                    >
                      {l.name}
                    </Link>
                  </td>
                  <td className="text-xs muted">
                    {l.titles.slice(0, 2).join(", ")} ·{" "}
                    {l.tickers.slice(0, 3).join(", ")}
                  </td>
                  <td className="tabular text-right buy">
                    {formatUsd(l.totalBought, true)}
                  </td>
                  <td className="tabular text-right">
                    {l.winRate1M != null ? formatPct(l.winRate1M, 0) : "—"}
                  </td>
                  <td
                    className={`tabular text-right ${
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

      <div className="grid lg:grid-cols-2 gap-6">
        <section>
          <div className="flex justify-between mb-2">
            <h2 className="text-sm font-semibold">Unusual activity</h2>
            <Link href="/unusual" className="text-xs text-[var(--accent)]">
              More →
            </Link>
          </div>
          <div className="panel overflow-auto max-h-[360px]">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Score</th>
                  <th>Ticker</th>
                  <th>Insider</th>
                  <th>Why</th>
                  <th className="text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {unusual.map((u) => (
                  <tr key={u.id}>
                    <td className="tabular">{u.unusualScore}</td>
                    <td>
                      <Link
                        href={`/transaction/${u.id}`}
                        className="text-[var(--accent)]"
                      >
                        {u.ticker}
                      </Link>
                    </td>
                    <td className="text-xs">{u.insider.canonicalName}</td>
                    <td className="text-xs muted">{u.reasons.join(" · ")}</td>
                    <td
                      className={`tabular text-right ${
                        u.tradeType === "P" ? "buy" : "sell"
                      }`}
                    >
                      {formatUsd(u.value, true)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-sm font-semibold mb-2">
            Buying streaks (same person / ticker)
          </h2>
          <div className="panel overflow-auto max-h-[360px]">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Insider</th>
                  <th>Ticker</th>
                  <th className="text-right">#</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {streaks.map((s) => (
                  <tr key={`${s.insiderId}-${s.ticker}`}>
                    <td>
                      <Link
                        href={`/insider/${s.insiderId}`}
                        className="hover:text-[var(--accent)]"
                      >
                        {s.name}
                      </Link>
                    </td>
                    <td>
                      <Link
                        href={`/company/${s.ticker}`}
                        className="text-[var(--accent)]"
                      >
                        {s.ticker}
                      </Link>
                    </td>
                    <td className="tabular text-right">{s.count}</td>
                    <td className="tabular text-right buy">
                      {formatUsd(s.totalValue, true)}
                    </td>
                  </tr>
                ))}
                {!streaks.length && (
                  <tr>
                    <td colSpan={4} className="muted text-center">
                      No multi-buy streaks in window.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section>
        <h2 className="text-sm font-semibold mb-2">Latest filings tape</h2>
        <div className="panel overflow-auto max-h-[400px]">
          <table className="data-table">
            <thead>
              <tr>
                <th>Filed</th>
                <th>Ticker</th>
                <th>Insider</th>
                <th>Type</th>
                <th className="text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              {tape.map((t) => (
                <tr key={t.id}>
                  <td className="tabular muted">{formatDate(t.filingDate)}</td>
                  <td>
                    <Link
                      href={`/transaction/${t.id}`}
                      className="text-[var(--accent)]"
                    >
                      {t.ticker}
                    </Link>
                  </td>
                  <td>
                    <Link href={`/insider/${t.insiderId}`}>{t.insider.canonicalName}</Link>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        t.tradeType === "P" ? "badge-buy" : "badge-sell"
                      }`}
                    >
                      {t.tradeType}
                    </span>
                  </td>
                  <td
                    className={`tabular text-right ${
                      t.tradeType === "P" ? "buy" : "sell"
                    }`}
                  >
                    {formatUsd(t.value, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
