"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { SyncButton } from "@/components/SyncButton";

type Watch = {
  id: string;
  type: string;
  label: string | null;
  rulesJson: string;
  createdAt: string;
  insider?: { id: string; canonicalName: string } | null;
  company?: { ticker: string; name: string } | null;
  transaction?: {
    id: string;
    ticker: string;
    tradeType: string;
    tradeDate: string;
  } | null;
};

type Alert = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  payloadJson: string;
};

export default function WatchesPage() {
  const [watches, setWatches] = useState<Watch[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/watches");
    const data = await res.json();
    setWatches(data.watches || []);
    setAlerts(data.alerts || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function removeWatch(id: string) {
    await fetch(`/api/watches?id=${id}`, { method: "DELETE" });
    load();
  }

  async function markAllRead() {
    await fetch("/api/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    load();
  }

  function watchHref(w: Watch) {
    if (w.type === "person" && w.insider) return `/insider/${w.insider.id}`;
    if (w.type === "ticker" && w.company) return `/company/${w.company.ticker}`;
    if (w.type === "transaction" && w.transaction)
      return `/transaction/${w.transaction.id}`;
    return "/";
  }

  function watchLabel(w: Watch) {
    if (w.label) return w.label;
    if (w.insider) return w.insider.canonicalName;
    if (w.company) return w.company.ticker;
    if (w.transaction)
      return `${w.transaction.ticker} ${w.transaction.tradeType}`;
    return w.type;
  }

  return (
    <div className="fade-up">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Watches & Alerts
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Demo user in-app watches for people, tickers, and single trades.
            Re-run sync to evaluate alert rules.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn" onClick={markAllRead}>
            Mark alerts read
          </button>
          <SyncButton label="Eval via sync" />
        </div>
      </div>

      {loading ? (
        <div className="skeleton h-40 w-full" />
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <section>
            <h2 className="text-sm font-semibold mb-3">
              Active watches ({watches.length})
            </h2>
            {!watches.length ? (
              <div className="panel p-6 text-sm text-[var(--text-muted)]">
                No watches yet. Open an insider or transaction and click Watch.
              </div>
            ) : (
              <div className="space-y-2">
                {watches.map((w) => (
                  <div
                    key={w.id}
                    className="panel p-4 flex items-start justify-between gap-3"
                  >
                    <div>
                      <div className="text-[10px] uppercase tracking-wide muted mb-1">
                        {w.type}
                      </div>
                      <Link
                        href={watchHref(w)}
                        className="font-medium hover:text-[var(--accent)]"
                      >
                        {watchLabel(w)}
                      </Link>
                      <div className="text-xs muted mt-1 tabular">
                        since {formatDate(w.createdAt)} · rules{" "}
                        {w.rulesJson}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => removeWatch(w.id)}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-sm font-semibold mb-3">
              In-app alerts ({alerts.filter((a) => !a.readAt).length} unread)
            </h2>
            {!alerts.length ? (
              <div className="panel p-6 text-sm text-[var(--text-muted)]">
                No alerts yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-[70vh] overflow-auto">
                {alerts.map((a) => {
                  const payload = JSON.parse(a.payloadJson || "{}") as {
                    transactionId?: string;
                  };
                  return (
                    <div
                      key={a.id}
                      className={`panel p-4 ${
                        a.readAt ? "opacity-60" : "border-[var(--accent)]"
                      }`}
                    >
                      <div className="flex justify-between gap-2">
                        <div className="font-medium text-sm">{a.title}</div>
                        <span className="text-[11px] muted tabular shrink-0">
                          {formatDate(a.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)] mt-1">
                        {a.body}
                      </p>
                      {payload.transactionId && (
                        <Link
                          href={`/transaction/${payload.transactionId}`}
                          className="text-xs text-[var(--accent)] mt-2 inline-block"
                        >
                          Open trade →
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
