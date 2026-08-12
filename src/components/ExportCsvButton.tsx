"use client";

import { Download } from "lucide-react";
import type { TxRow } from "@/components/TransactionTable";
import { formatDate } from "@/lib/format";

function csvEscape(v: string | number | null | undefined) {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function ExportCsvButton({ rows }: { rows: TxRow[] }) {
  function exportCsv() {
    const header = [
      "filingDate",
      "tradeDate",
      "filingDelayDays",
      "ticker",
      "company",
      "insider",
      "tradeType",
      "price",
      "qty",
      "value",
      "ownedAfter",
      "deltaOwnPct",
      "accession",
      "secUrl",
    ];
    const lines = [
      header.join(","),
      ...rows.map((r) =>
        [
          formatDate(r.filingDate),
          formatDate(r.tradeDate),
          r.filingDelayDays,
          r.ticker,
          r.company?.name,
          r.insider?.canonicalName,
          r.tradeType,
          r.price,
          r.qty,
          r.value,
          r.ownedAfter,
          r.deltaOwnPct,
          r.filing?.accessionNo,
          r.filing?.url,
        ]
          .map(csvEscape)
          .join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shorly-insider-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button type="button" className="btn" onClick={exportCsv} disabled={!rows.length}>
      <Download size={14} />
      Export CSV
    </button>
  );
}
