"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Radar, Search, UserRoundSearch, Eye, ChartColumn, Trophy, Zap } from "lucide-react";
import { cn } from "@/lib/format";
import { useEffect, useState } from "react";

const links = [
  { href: "/", label: "Feed", icon: Radar },
  { href: "/analytics", label: "Analytics", icon: ChartColumn },
  { href: "/screener", label: "Screener", icon: Search },
  { href: "/unusual", label: "Unusual", icon: Zap },
  { href: "/leaderboards", label: "Leaders", icon: Trophy },
  { href: "/insiders", label: "Insiders", icon: UserRoundSearch },
  { href: "/watches", label: "Watches", icon: Eye },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    fetch("/api/alerts")
      .then((r) => r.json())
      .then((d) => {
        const n = (d.alerts || []).filter((a: { readAt: string | null }) => !a.readAt).length;
        setUnread(n);
      })
      .catch(() => {});
  }, [pathname]);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[rgba(10,16,24,0.92)] backdrop-blur-md">
        <div className="mx-auto max-w-[1400px] px-4 h-14 flex items-center gap-6">
          <Link href="/" className="flex items-baseline gap-2 shrink-0">
            <span className="text-lg font-semibold tracking-tight text-[var(--text)]">
              Shorly
            </span>
            <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
              Insider
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 flex-1">
            {links.map(({ href, label, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm transition-colors",
                    active
                      ? "bg-[rgba(61,156,240,0.12)] text-[var(--accent)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[rgba(255,255,255,0.03)]",
                  )}
                >
                  <Icon size={14} />
                  {label}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/watches"
            className="ml-auto relative flex items-center gap-2 text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <Bell size={16} />
            {unread > 0 && (
              <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[var(--sell)] text-[10px] text-white flex items-center justify-center tabular">
                {unread}
              </span>
            )}
            <span className="hidden sm:inline">Alerts</span>
          </Link>
        </div>

        <nav className="md:hidden flex border-t border-[var(--border)] overflow-x-auto">
          {links.map(({ href, label }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex-1 text-center py-2 text-xs",
                  active ? "text-[var(--accent)]" : "text-[var(--text-muted)]",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 py-5">{children}</main>

      <footer className="mx-auto w-full max-w-[1400px] px-4 pb-8">
        <p className="disclaimer">
          Data from public SEC Form 4 / Form 4/A filings (EDGAR). This is not
          investment advice. Reported ownership after a transaction is not a
          complete private brokerage portfolio. Prices via Yahoo Finance for
          research snapshots only. Rate-limit friendly SEC crawling; do not
          scrape OpenInsider.
        </p>
      </footer>
    </div>
  );
}
