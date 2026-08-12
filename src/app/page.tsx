import Link from "next/link";
import {
  clusterBuys,
  largeSales,
  latestBuys,
  pennyStockBuys,
} from "@/lib/queries";
import { prisma } from "@/lib/db";
import { TransactionTable } from "@/components/TransactionTable";
import { SyncButton } from "@/components/SyncButton";
import { formatDate, formatUsd } from "@/lib/format";
import { POPULAR_SCREENS } from "@/lib/popular-screens";
import { marketOverview, unusualTrades } from "@/lib/analytics";

export const dynamic = "force-dynamic";

function Section({
  title,
  subtitle,
  children,
  action,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="fade-up mb-8">
      <div className="flex items-end justify-between gap-4 mb-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight">{title}</h2>
          {subtitle && (
            <p className="text-xs text-[var(--text-muted)] mt-0.5">{subtitle}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default async function DashboardPage() {
  const [buys, clusters, sales, pennies, lastSync, counts, overview, unusual] =
    await Promise.all([
      latestBuys(25),
      clusterBuys(7, 12),
      largeSales(25),
      pennyStockBuys(12),
      prisma.syncRun.findFirst({ orderBy: { startedAt: "desc" } }),
      Promise.all([
        prisma.transaction.count(),
        prisma.insider.count(),
        prisma.filing.count(),
      ]),
      marketOverview(30),
      unusualTrades(8),
    ]);

  const empty = counts[0] === 0;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 fade-up">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Insider Feed</h1>
          <p className="text-sm text-[var(--text-muted)] mt-1 max-w-xl">
            Latest Form 4 open-market activity from SEC EDGAR. Click any row for
            trade detail, person profile, or ticker context.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 text-xs tabular text-[var(--text-muted)]">
          <span className="panel px-3 py-2">{counts[0]} txs</span>
          <span className="panel px-3 py-2">{counts[1]} insiders</span>
          <span className="panel px-3 py-2">{counts[2]} filings</span>
          {lastSync && (
            <span className="panel px-3 py-2">
              sync {lastSync.status} · {formatDate(lastSync.startedAt)}
            </span>
          )}
          <SyncButton label="Sync" />
        </div>
      </div>

      {!empty && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 fade-up">
          <div className="panel p-3">
            <div className="label">30d net flow</div>
            <div
              className={`tabular text-lg ${
                overview.netValue >= 0 ? "buy" : "sell"
              }`}
            >
              {formatUsd(overview.netValue, true)}
            </div>
          </div>
          <div className="panel p-3">
            <div className="label">30d buys</div>
            <div className="tabular buy text-lg">
              {formatUsd(overview.buyValue, true)}
            </div>
          </div>
          <div className="panel p-3">
            <div className="label">30d sales</div>
            <div className="tabular sell text-lg">
              {formatUsd(overview.sellValue, true)}
            </div>
          </div>
          <div className="panel p-3 flex flex-col justify-center gap-1">
            <Link href="/analytics" className="text-xs text-[var(--accent)]">
              Analytics hub →
            </Link>
            <Link href="/leaderboards" className="text-xs text-[var(--accent)]">
              Leaderboards →
            </Link>
            <Link href="/unusual" className="text-xs text-[var(--accent)]">
              Unusual trades →
            </Link>
          </div>
        </div>
      )}

      <section className="mb-6 fade-up">
        <h2 className="text-sm font-semibold mb-2">Popular screens</h2>
        <div className="flex flex-wrap gap-2">
          {POPULAR_SCREENS.slice(0, 8).map((s) => (
            <Link key={s.id} href={s.href} className="btn text-xs">
              {s.name}
            </Link>
          ))}
        </div>
      </section>

      {empty && (
        <div className="panel p-8 mb-8 text-center fade-up">
          <p className="text-[var(--text-muted)] mb-4">
            Database is empty. Run a SEC sync to pull Form 4 filings for the seed
            universe (AAPL, META, TSLA, NVDA, AMZN, MSFT).
          </p>
          <SyncButton />
          <p className="text-xs text-[var(--text-dim)] mt-3">
            Or locally: <code className="tabular">npm run sync</code>
          </p>
        </div>
      )}

      {!!unusual.length && (
        <Section
          title="Unusual activity"
          subtitle="Large $, high ΔOwn, C-level buys, fast/late filers"
          action={
            <Link href="/unusual" className="text-xs text-[var(--accent)]">
              All unusual →
            </Link>
          }
        >
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Score</th>
                  <th>Ticker</th>
                  <th>Insider</th>
                  <th>Signals</th>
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
                        className="text-[var(--accent)] font-medium"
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
        </Section>
      )}

      <Section
        title="Latest Insider Buys"
        subtitle="Open-market purchases (code P)"
        action={
          <Link href="/screener?types=P" className="text-xs text-[var(--accent)]">
            Open in screener →
          </Link>
        }
      >
        <TransactionTable rows={buys as never} empty="No purchases yet." />
      </Section>

      <Section
        title="Cluster Buys"
        subtitle="2+ insiders buying the same ticker within 7 days"
      >
        {!clusters.length ? (
          <div className="panel p-6 text-sm text-[var(--text-muted)]">
            No cluster activity in the recent window.
          </div>
        ) : (
          <div className="panel overflow-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Window</th>
                  <th>Insiders</th>
                  <th className="text-right">Total value</th>
                  <th>Participants</th>
                </tr>
              </thead>
              <tbody>
                {clusters.map((c) => (
                  <tr key={`${c.ticker}-${c.windowStart.toISOString()}`}>
                    <td>
                      <Link
                        href={`/company/${c.ticker}`}
                        className="text-[var(--accent)] font-medium"
                      >
                        {c.ticker}
                      </Link>
                    </td>
                    <td className="tabular muted">
                      {formatDate(c.windowStart)} → {formatDate(c.windowEnd)}
                    </td>
                    <td className="tabular">{c.insiderCount}</td>
                    <td className="tabular text-right buy font-medium">
                      {formatUsd(c.totalValue, true)}
                    </td>
                    <td className="text-xs">
                      {[
                        ...new Set(
                          c.transactions.map((t) => t.insider.canonicalName),
                        ),
                      ]
                        .slice(0, 4)
                        .join(", ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section
        title="Large Sales"
        subtitle="$100k+ dispositions (code S)"
        action={
          <Link
            href="/screener?types=S&minValue=100000"
            className="text-xs text-[var(--accent)]"
          >
            Open in screener →
          </Link>
        }
      >
        <TransactionTable rows={sales as never} empty="No large sales yet." />
      </Section>

      <Section title="Penny Stock Buys" subtitle="Purchases priced at $5 or less">
        <TransactionTable rows={pennies as never} empty="No penny buys yet." />
      </Section>
    </div>
  );
}
