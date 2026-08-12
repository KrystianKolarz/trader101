import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PriceChart } from "@/components/PriceChart";
import { WatchButton } from "@/components/WatchButton";
import {
  formatDate,
  formatPct,
  formatQty,
  formatUsd,
  isBuyType,
} from "@/lib/format";
import { getCurrentPrice } from "@/lib/prices/yahoo";
import { ExternalLink } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function TransactionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tx = await prisma.transaction.findUnique({
    where: { id },
    include: {
      insider: true,
      company: true,
      filing: true,
    },
  });
  if (!tx) notFound();

  const related = await prisma.transaction.findMany({
    where: {
      insiderId: tx.insiderId,
      ticker: tx.ticker,
      id: { not: tx.id },
    },
    orderBy: { tradeDate: "desc" },
    take: 15,
  });

  const from = new Date(tx.tradeDate.getTime() - 14 * 86_400_000);
  const bars = await prisma.priceBar.findMany({
    where: { ticker: tx.ticker, date: { gte: from } },
    orderBy: { date: "asc" },
  });

  let currentPrice: number | null = bars[bars.length - 1]?.close ?? null;
  if (currentPrice == null) {
    currentPrice = await getCurrentPrice(tx.ticker);
  }

  const perf = JSON.parse(tx.perfJson || "{}") as Record<string, number | null>;

  let pnl: { unrealized: number; pct: number } | null = null;
  if (isBuyType(tx.tradeType) && tx.price != null && currentPrice != null) {
    pnl = {
      unrealized: (currentPrice - tx.price) * tx.qty,
      pct: ((currentPrice - tx.price) / tx.price) * 100,
    };
  }

  return (
    <div className="fade-up max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
        <div>
          <div className="text-xs text-[var(--text-muted)] mb-1">
            Transaction · {tx.filing.accessionNo}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">
            <Link href={`/company/${tx.ticker}`} className="text-[var(--accent)]">
              {tx.ticker}
            </Link>{" "}
            <span
              className={
                isBuyType(tx.tradeType) ? "buy" : "sell"
              }
            >
              {tx.tradeTypeLabel}
            </span>
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            <Link href={`/insider/${tx.insider.id}`} className="hover:text-[var(--accent)]">
              {tx.insider.canonicalName}
            </Link>
            {" · "}
            {tx.company.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <WatchButton
            type="transaction"
            transactionId={tx.id}
            label={`${tx.ticker} ${tx.tradeType} ${formatDate(tx.tradeDate)}`}
            rules={{ priceMovePct: 5 }}
          />
          <a
            href={tx.filing.url}
            target="_blank"
            rel="noreferrer"
            className="btn"
          >
            <ExternalLink size={14} />
            SEC filing
          </a>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        {[
          ["Trade date", formatDate(tx.tradeDate)],
          ["Filing date", formatDate(tx.filingDate)],
          ["Filing delay", `${tx.filingDelayDays}d`],
          ["Type", tx.tradeType],
          ["Price", formatUsd(tx.price)],
          ["Qty", formatQty(tx.qty)],
          ["Value", formatUsd(tx.value, true)],
          ["Owned after", formatQty(tx.ownedAfter)],
          ["Owned before*", formatQty(tx.ownedBefore)],
          ["Δ Own %", formatPct(tx.deltaOwnPct)],
          ["Current px", formatUsd(currentPrice)],
          [
            "Marked P&L",
            pnl
              ? `${formatUsd(pnl.unrealized, true)} (${formatPct(pnl.pct)})`
              : "—",
          ],
        ].map(([k, v]) => (
          <div key={k} className="panel p-3">
            <div className="label">{k}</div>
            <div
              className={`tabular text-sm ${
                k === "Marked P&L" && pnl
                  ? pnl.pct >= 0
                    ? "buy"
                    : "sell"
                  : ""
              }`}
            >
              {v}
            </div>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-[var(--text-dim)] mb-4">
        * Owned before is inferred from owned-after ± qty. Reported ownership ≠
        full private portfolio.
      </p>

      <h2 className="text-sm font-semibold mb-2">Price since trade</h2>
      <PriceChart
        bars={bars}
        tradeDate={tx.tradeDate}
        tradePrice={tx.price}
      />

      <div className="grid grid-cols-4 gap-3 my-4">
        {(["1D", "1W", "1M", "6M"] as const).map((h) => {
          const v = perf[h];
          return (
            <div key={h} className="panel p-3 text-center">
              <div className="label">{h}</div>
              <div
                className={`tabular text-lg ${
                  v == null ? "muted" : v >= 0 ? "buy" : "sell"
                }`}
              >
                {formatPct(v)}
              </div>
            </div>
          );
        })}
      </div>

      <h2 className="text-sm font-semibold mb-2 mt-6">
        Related filings — same person / {tx.ticker}
      </h2>
      {!related.length ? (
        <div className="panel p-4 text-sm text-[var(--text-muted)]">
          No other transactions for this pair.
        </div>
      ) : (
        <div className="panel overflow-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Trade</th>
                <th>Type</th>
                <th className="text-right">Value</th>
                <th className="text-right">Owned</th>
              </tr>
            </thead>
            <tbody>
              {related.map((r) => (
                <tr key={r.id}>
                  <td>
                    <Link
                      href={`/transaction/${r.id}`}
                      className="hover:text-[var(--accent)] tabular"
                    >
                      {formatDate(r.tradeDate)}
                    </Link>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        isBuyType(r.tradeType) ? "badge-buy" : "badge-sell"
                      }`}
                    >
                      {r.tradeType}
                    </span>
                  </td>
                  <td className="tabular text-right">{formatUsd(r.value, true)}</td>
                  <td className="tabular text-right muted">
                    {formatQty(r.ownedAfter)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
