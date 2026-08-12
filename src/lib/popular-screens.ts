/** OpenInsider-style popular screen definitions (safe for client bundles) */
export const POPULAR_SCREENS = [
  {
    id: "ceo-buys",
    name: "CEO / CFO Buys",
    description: "Open-market purchases by CEO or CFO",
    href: "/screener?types=P&title=CEO%2CCFO&noDeriv=1&sort=filingDate",
  },
  {
    id: "officer-buys-7d",
    name: "Officer Buys (recent)",
    description: "Purchases, exclude derivatives, sorted by filing",
    href: "/screener?types=P&noDeriv=1&maxDelay=3&minValue=25000",
  },
  {
    id: "cluster",
    name: "Cluster-friendly",
    description: "Purchases ≥ $50k — look for multi-insider names on Feed",
    href: "/screener?types=P&minValue=50000&noDeriv=1",
  },
  {
    id: "large-buys",
    name: "Large Buys ≥ $100k",
    description: "Sizeable open-market purchases",
    href: "/screener?types=P&minValue=100000&noDeriv=1&sort=value",
  },
  {
    id: "large-sales",
    name: "Large Sales ≥ $100k",
    description: "Sizeable dispositions",
    href: "/screener?types=S&minValue=100000&noDeriv=1&sort=value",
  },
  {
    id: "fast-filers",
    name: "Fast Filers (≤1 day)",
    description: "Purchases filed within 1 day of trade",
    href: "/screener?types=P&maxDelay=1&noDeriv=1",
  },
  {
    id: "high-delta",
    name: "High Δ Ownership",
    description: "Ownership jumped ≥ 10% on the trade",
    href: "/screener?types=P&minDelta=10&noDeriv=1&sort=deltaOwnPct",
  },
  {
    id: "penny",
    name: "Penny Stock Buys",
    description: "Purchases at ≤ $5",
    href: "/screener?types=P&maxPrice=5&noDeriv=1",
  },
  {
    id: "tech",
    name: "Technology sector",
    description: "All recent tech Form 4 lines",
    href: "/screener?sector=Technology&noDeriv=1",
  },
  {
    id: "ten-pct",
    name: "10% owners",
    description: "Activity involving 10% owners",
    href: "/screener?title=10%25&noDeriv=1",
  },
] as const;
