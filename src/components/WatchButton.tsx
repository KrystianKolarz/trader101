"use client";

import { useState } from "react";
import { Eye, Loader2 } from "lucide-react";

export function WatchButton({
  type,
  insiderId,
  companyId,
  transactionId,
  label,
  rules,
}: {
  type: "person" | "ticker" | "transaction";
  insiderId?: string;
  companyId?: string;
  transactionId?: string;
  label?: string;
  rules?: Record<string, unknown>;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );

  async function onClick() {
    setStatus("loading");
    try {
      const res = await fetch("/api/watches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          insiderId,
          companyId,
          transactionId,
          label,
          rules: rules ?? (type === "transaction" ? { priceMovePct: 5 } : {}),
        }),
      });
      if (!res.ok) throw new Error("fail");
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }

  return (
    <button
      type="button"
      className="btn btn-buy"
      onClick={onClick}
      disabled={status === "loading" || status === "done"}
    >
      {status === "loading" ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <Eye size={14} />
      )}
      {status === "done"
        ? "Watching"
        : status === "error"
          ? "Retry"
          : type === "transaction"
            ? "Watch this trade"
            : type === "person"
              ? "Watch person"
              : "Watch ticker"}
    </button>
  );
}
