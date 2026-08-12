"use client";

import { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";

type Result = {
  id: string;
  canonicalName: string;
  roles: { title: string; company: { ticker: string; name: string } }[];
  _count: { transactions: number };
};

export default function InsidersSearchPage() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);

  async function search(value: string) {
    setQ(value);
    if (value.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/insiders?q=${encodeURIComponent(value)}`);
      const data = await res.json();
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fade-up max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight mb-1">Find insiders</h1>
      <p className="text-sm text-[var(--text-muted)] mb-5">
        Fuzzy search by name. Open a profile for reported ownership, timeline, and
        watch alerts.
      </p>

      <div className="relative mb-6">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
        />
        <input
          className="input pl-9 py-3 text-base"
          placeholder="e.g. Brian Chesky, Tim Cook…"
          value={q}
          onChange={(e) => search(e.target.value)}
          autoFocus
        />
      </div>

      {loading && <div className="skeleton h-16 w-full mb-3" />}

      <div className="space-y-2">
        {results.map((r) => (
          <Link
            key={r.id}
            href={`/insider/${r.id}`}
            className="panel block p-4 hover:border-[var(--accent)] transition-colors"
          >
            <div className="font-medium">{r.canonicalName}</div>
            <div className="text-xs text-[var(--text-muted)] mt-1">
              {r.roles
                .slice(0, 4)
                .map((role) => `${role.company.ticker} (${role.title})`)
                .join(" · ") || "No roles linked"}
              {" · "}
              {r._count.transactions} txs
            </div>
          </Link>
        ))}
        {!loading && q.length >= 2 && !results.length && (
          <div className="panel p-6 text-sm text-[var(--text-muted)] text-center">
            No matches. Sync more filings or try another spelling.
          </div>
        )}
      </div>
    </div>
  );
}
