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
  const [buys, clusters, sales, pennies, lastSync, counts] = await Promise.all([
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
