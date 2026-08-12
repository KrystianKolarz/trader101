"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatDate, formatPct, formatQty, formatUsd, isBuyType, isSaleType } from "@/lib/format";

export type TxRow = {
  id: string;
  ticker: string;
  tradeDate: string | Date;
  filingDate: string | Date;
  filingDelayDays: number;
  tradeType: string;
  tradeTypeLabel: string;
  price: number | null;
  qty: number;
  value: number | null;
  ownedAfter: number | null;
  deltaOwnPct: number | null;
  isDerivative?: boolean;
  isAmended?: boolean;
  isMultiDay?: boolean;
  perfJson?: string | null;
  insider: { id: string; canonicalName: string };
  company: { name: string; sector?: string | null };
  filing?: { url: string; accessionNo: string };
};

function TypeBadge({ type }: { type: string }) {
  const buy = isBuyType(type);
  const sell = isSaleType(type);
  return (
    <span
      className={`badge ${buy ? "badge-buy" : sell ? "badge-sell" : "badge-neutral"}`}
    >
      {type}
    </span>
  );
}

function PerfCell({ perfJson }: { perfJson?: string | null }) {
  const perf = JSON.parse(perfJson || "{}") as Record<string, number | null>;
  const v = perf["1M"] ?? perf["1W"] ?? null;
  if (v == null) return <span className="muted">—</span>;
  return (
    <span className={`tabular ${v >= 0 ? "buy" : "sell"}`}>{formatPct(v)}</span>
  );
}

export function TransactionTable({
  rows,
  empty = "No transactions match.",
}: {
  rows: TxRow[];
  empty?: string;
}) {
  const router = useRouter();

  if (!rows.length) {
    return (
      <div className="panel p-8 text-center text-[var(--text-muted)] text-sm">
        {empty}
      </div>
    );
  }

  return (
    <div className="panel overflow-auto max-h-[70vh]">
      <table className="data-table">
        <thead>
          <tr>
            <th>Filing</th>
            <th>Trade</th>
            <th>Δd</th>
            <th>Ticker</th>
            <th>Insider</th>
            <th>Type</th>
            <th className="text-right">Price</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Value</th>
            <th className="text-right">Owned</th>
            <th className="text-right">ΔOwn</th>
            <th className="text-right">1M</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              className="cursor-pointer"
              onClick={(e) => {
                const t = e.target as HTMLElement;
                if (t.closest("a")) return;
                router.push(`/transaction/${r.id}`);
              }}
            >
              <td className="tabular muted">
                <Link href={`/transaction/${r.id}`} className="hover:text-[var(--accent)]">
                  {formatDate(r.filingDate)}
                </Link>
              </td>
              <td className="tabular">
                <Link href={`/transaction/${r.id}`}>{formatDate(r.tradeDate)}</Link>
              </td>
              <td className="tabular muted">{r.filingDelayDays}d</td>
              <td>
                <Link
                  href={`/company/${r.ticker}`}
                  className="text-[var(--accent)] hover:underline font-medium"
                  onClick={(e) => e.stopPropagation()}
                >
                  {r.ticker}
                </Link>
              </td>
              <td>
                <Link
                  href={`/insider/${r.insider.id}`}
                  className="hover:text-[var(--accent)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  {r.insider.canonicalName}
                </Link>
              </td>
              <td>
                <Link href={`/transaction/${r.id}`}>
                  <TypeBadge type={r.tradeType} />
                </Link>
                {r.isAmended && (
                  <span className="ml-1 text-[10px] text-[var(--warn)]">A</span>
                )}
              </td>
              <td className="tabular text-right">{formatUsd(r.price)}</td>
              <td className="tabular text-right">{formatQty(r.qty)}</td>
              <td
                className={`tabular text-right font-medium ${
                  isBuyType(r.tradeType)
                    ? "buy"
                    : isSaleType(r.tradeType)
                      ? "sell"
                      : ""
                }`}
              >
                <Link href={`/transaction/${r.id}`}>{formatUsd(r.value, true)}</Link>
              </td>
              <td className="tabular text-right muted">{formatQty(r.ownedAfter)}</td>
              <td
                className={`tabular text-right ${
                  (r.deltaOwnPct ?? 0) >= 0 ? "buy" : "sell"
                }`}
              >
                {formatPct(r.deltaOwnPct)}
              </td>
              <td className="text-right">
                <PerfCell perfJson={r.perfJson} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
