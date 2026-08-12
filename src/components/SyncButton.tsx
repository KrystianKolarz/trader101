"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export function SyncButton({ label = "Run SEC sync" }: { label?: string }) {
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">("idle");
  const [msg, setMsg] = useState("");
  const router = useRouter();

  async function run() {
    setStatus("loading");
    setMsg("");
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed");
      setStatus("ok");
      setMsg(`Filings ${data.filingsSeen}, txs ~${data.txUpserted}`);
      router.refresh();
    } catch (e) {
      setStatus("error");
      setMsg((e as Error).message);
    }
  }

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <button
        type="button"
        className="btn btn-primary"
        onClick={run}
        disabled={status === "loading"}
      >
        {status === "loading" ? (
          <Loader2 size={14} className="animate-spin" />
        ) : (
          <RefreshCw size={14} />
        )}
        {status === "loading" ? "Syncing (may take a few min)…" : label}
      </button>
      {msg && (
        <span
          className={`text-xs ${status === "error" ? "sell" : "text-[var(--text-muted)]"}`}
        >
          {msg}
        </span>
      )}
    </div>
  );
}
