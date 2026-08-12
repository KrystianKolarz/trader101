"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { TransactionTable, type TxRow } from "@/components/TransactionTable";
import { ExportCsvButton } from "@/components/ExportCsvButton";
import { POPULAR_SCREENS } from "@/lib/popular-screens";

const PRESET_KEY = "shorly-screener-presets";

type Preset = { name: string; query: string };

type Filters = {
  tickers: string;
  insider: string;
  types: string;
  title: string;
  minValue: string;
  maxValue: string;
  maxDelay: string;
  minDelta: string;
  maxPrice: string;
  sector: string;
  sort: string;
  order: string;
  noDeriv: boolean;
};

function filtersFromParams(sp: URLSearchParams): Filters {
  return {
    tickers: sp.get("tickers") || "",
    insider: sp.get("insider") || "",
    types: sp.get("types") || "",
    title: sp.get("title") || "",
    minValue: sp.get("minValue") || "",
    maxValue: sp.get("maxValue") || "",
    maxDelay: sp.get("maxDelay") || "",
    minDelta: sp.get("minDelta") || "",
    maxPrice: sp.get("maxPrice") || "",
    sector: sp.get("sector") || "",
    sort: sp.get("sort") || "filingDate",
    order: sp.get("order") || "desc",
    noDeriv: sp.get("noDeriv") === "1",
  };
}

export default function ScreenerPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [rows, setRows] = useState<TxRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [presets, setPresets] = useState<Preset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [filters, setFilters] = useState<Filters>(() => filtersFromParams(sp));

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PRESET_KEY);
      if (raw) setPresets(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  const load = useCallback(
    async (p = 1, f = filters) => {
      const q = new URLSearchParams();
      if (f.tickers) q.set("tickers", f.tickers);
      if (f.insider) q.set("insider", f.insider);
      if (f.types) q.set("types", f.types);
      if (f.title) q.set("title", f.title);
      if (f.minValue) q.set("minValue", f.minValue);
      if (f.maxValue) q.set("maxValue", f.maxValue);
      if (f.maxDelay) q.set("maxDelay", f.maxDelay);
      if (f.minDelta) q.set("minDelta", f.minDelta);
      if (f.maxPrice) q.set("maxPrice", f.maxPrice);
      if (f.sector) q.set("sector", f.sector);
      if (f.noDeriv) q.set("noDeriv", "1");
      q.set("sort", f.sort);
      q.set("order", f.order);
      q.set("page", String(p));
      q.set("pageSize", "50");

      startTransition(() => {
        router.replace(`/screener?${q.toString()}`, { scroll: false });
      });

      const res = await fetch(`/api/transactions?${q.toString()}`);
      const data = await res.json();
      setRows(data.rows || []);
      setTotal(data.total || 0);
      setPage(data.page || 1);
    },
    [filters, router],
  );

  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function savePreset() {
    if (!presetName.trim()) return;
    const q = window.location.search.slice(1);
    const next = [
      ...presets.filter((p) => p.name !== presetName),
      { name: presetName, query: q },
    ];
    setPresets(next);
    localStorage.setItem(PRESET_KEY, JSON.stringify(next));
    setPresetName("");
  }

  function applyPreset(p: Preset) {
    const next = filtersFromParams(new URLSearchParams(p.query));
    setFilters(next);
    load(1, next);
  }

  function applyPopular(href: string) {
    const q = href.split("?")[1] || "";
    const next = filtersFromParams(new URLSearchParams(q));
    setFilters(next);
    load(1, next);
  }

  const pages = Math.max(1, Math.ceil(total / 50));

  return (
    <div className="fade-up">
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Screener</h1>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Filter Form 4 lines like OpenInsider — plus CSV export and popular
          screens.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {POPULAR_SCREENS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="btn text-xs"
            title={s.description}
            onClick={() => applyPopular(s.href)}
          >
            {s.name}
          </button>
        ))}
        <Link href="/analytics" className="btn text-xs">
          Analytics hub →
        </Link>
      </div>

      <div className="panel p-4 mb-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {(
          [
            ["tickers", "Tickers (comma)", "AAPL,META"],
            ["insider", "Insider name", "Cook"],
            ["types", "Trade types", "P,S"],
            ["title", "Title (CEO,CFO…)", "CEO,CFO"],
            ["minValue", "Min value $", "100000"],
            ["maxValue", "Max value $", ""],
            ["maxDelay", "Max filing delay (d)", "2"],
            ["minDelta", "Min Δ Own %", "10"],
            ["maxPrice", "Max price $", "5"],
            ["sector", "Sector", "Technology"],
          ] as const
        ).map(([key, label, ph]) => (
          <div key={key}>
            <label className="label">{label}</label>
            <input
              className="input"
              placeholder={ph}
              value={filters[key]}
              onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
            />
          </div>
        ))}
        <div>
          <label className="label">Sort</label>
          <select
            className="input"
            value={filters.sort}
            onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
          >
            <option value="filingDate">Filing date</option>
            <option value="tradeDate">Trade date</option>
            <option value="value">Value</option>
            <option value="deltaOwnPct">Δ Own %</option>
          </select>
        </div>
        <div>
          <label className="label">Order</label>
          <select
            className="input"
            value={filters.order}
            onChange={(e) => setFilters({ ...filters, order: e.target.value })}
          >
            <option value="desc">Desc</option>
            <option value="asc">Asc</option>
          </select>
        </div>
        <div className="flex items-end gap-2 col-span-2">
          <label className="flex items-center gap-2 text-sm text-[var(--text-muted)] mb-2">
            <input
              type="checkbox"
              checked={filters.noDeriv}
              onChange={(e) =>
                setFilters({ ...filters, noDeriv: e.target.checked })
              }
            />
            Exclude derivatives
          </label>
        </div>
        <div className="flex items-end gap-2 flex-wrap col-span-2 md:col-span-4 lg:col-span-6">
          <button type="button" className="btn btn-primary" onClick={() => load(1)}>
            Apply filters
          </button>
          <ExportCsvButton rows={rows} />
          <input
            className="input max-w-[180px]"
            placeholder="Preset name"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
          />
          <button type="button" className="btn" onClick={savePreset}>
            Save preset
          </button>
          {presets.map((p) => (
            <button
              key={p.name}
              type="button"
              className="btn"
              onClick={() => applyPreset(p)}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between mb-2 text-xs text-[var(--text-muted)]">
        <span>
          {total} results {pending ? "· updating…" : ""}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn"
            disabled={page <= 1}
            onClick={() => load(page - 1)}
          >
            Prev
          </button>
          <span className="tabular self-center">
            {page} / {pages}
          </span>
          <button
            type="button"
            className="btn"
            disabled={page >= pages}
            onClick={() => load(page + 1)}
          >
            Next
          </button>
        </div>
      </div>

      <TransactionTable rows={rows} />
    </div>
  );
}
