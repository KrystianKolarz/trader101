# Implementation plan (executed)

1. Scaffold Next.js App Router + Tailwind + Prisma (SQLite)
2. Schema: Company, Insider, Role, Filing, Transaction, PriceBar, Watch, Alert
3. SEC EDGAR client + Form 4 XML parser + idempotent ingest
4. Yahoo price snapshots → 1D/1W/1M/6M performance
5. API: feed, screener, transaction, insider, company, watches, alerts, sync
6. UI: Feed, Screener, Transaction detail, Insider profile, Company, Watches
7. Demo-user watches (person + single trade) + in-app alerts
8. README + sample seed fallback
