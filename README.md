# Shorly Insider

SEC Form 4 insider transaction tracker — research & screening, inspired by OpenInsider UX, powered by **SEC EDGAR** (not OpenInsider scraping).

**Working name:** Shorly Insider  
**Stack:** Next.js 15 (App Router) · TypeScript · Tailwind · Prisma · SQLite (swap to Postgres for prod) · Yahoo Finance price snapshots

> **Disclaimer:** Data comes from public SEC Form 4 / Form 4/A filings. This is **not investment advice**. **Reported ownership** after a transaction is **not** a complete private brokerage portfolio.

---

## Features (MVP)

| Area | What you get |
|------|----------------|
| **Feed** | Buys, clusters, large sales, penny, unusual highlights, 30d flow, popular screens |
| **Analytics** | Market overview, ticker sentiment, sector heatmap, top buyers/sellers, filings tape |
| **Leaderboards** | Smart-money by 1M/6M win rate & avg return; largest buyers/sellers |
| **Unusual** | Scored notable trades (size, ΔOwn, C-level, filing speed) + buying streaks |
| **Screener** | Filters + popular screens + **CSV export** + saved presets |
| **Transaction** | Context, price chart, 1D–6M perf, marked P&L, related filings, watch trade |
| **Insider profile** | Roles, reported ownership, timeline, aggregates / win rates, watch person |
| **Company** | **90d sentiment**, insiders, ownership, clusters, recent txs |
| **Watches & alerts** | Person / ticker / single trade — in-app alerts (demo user) |

---

## Architecture

```
SEC EDGAR (submissions JSON + ownership XML)
        │
        ▼
  ingest (idempotent upsert by accession / transactionHash)
        │
        ▼
   SQLite / Postgres (Prisma)
        │
   ┌────┴────┐
   ▼         ▼
 Next.js   Yahoo Finance
 pages +   (price bars +
 API       performance)
```

### Data model (sketch)

- `Company` · `Insider` (+ aliases) · `InsiderRole`
- `Filing` (accessionNo) · `Transaction` (line-level, hashed)
- `PriceBar` · `Watch` · `Alert` · `SyncRun` · demo `User`

### Ingest notes

- Polite SEC client (`SEC_USER_AGENT` required by SEC)
- Idempotent upsert on `accessionNo` / `transactionHash`
- Form 4/A flagged as amendments
- Insider name normalization + alias merge
- Optional cron: hit `POST /api/sync` every 15–60 min during market hours

---

## Quick start

```bash
npm install
cp .env.example .env   # or use existing .env
npx prisma migrate dev
npm run seed:sample    # offline demo data (always works)
# and/or:
npm run sync           # live SEC EDGAR Form 4 for seed tickers
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Next.js dev server |
| `npm run build` / `start` | Production |
| `npm run sync` | Pull recent Form 4s for AAPL, META, TSLA, NVDA, AMZN, MSFT + price perf |
| `npm run seed:sample` | Deterministic sample rows if SEC is blocked |
| `npm run db:studio` | Prisma Studio |

### Environment

```env
DATABASE_URL="file:./dev.db"
SEC_USER_AGENT="ShorlyInsider/0.1 (research; you@email.com)"
DEMO_USER_EMAIL="demo@shorly.app"
```

For Postgres, set `provider = "postgresql"` in `prisma/schema.prisma` and point `DATABASE_URL` at your instance.

---

## Data sources & limits

| Source | Use |
|--------|-----|
| **SEC `data.sec.gov` submissions** | List Form 4 / 4/A per CIK |
| **SEC Archives ownership XML** | Parse non-derivative / derivative lines |
| **Yahoo Finance chart API** | Daily bars + 1D/1W/1M/6M snapshots (easy to replace with Polygon / Twelve Data) |

**Do not** scrape OpenInsider as a primary source (ToS / fragility). Use it only as UX reference.

SEC expects a descriptive User-Agent and polite rate limits (~≥100–200ms between requests in this client).

---

## Watchlists

MVP uses a **demo user** (`DEMO_USER_EMAIL`) — no Clerk/Auth.js yet. Watching a person or trade creates an in-app alert; re-running sync evaluates rules (e.g. new buys, ±% price move on a watched trade).

---

## Project layout

```
prisma/schema.prisma      # DB schema
prisma/seed.ts            # live SEC sync entry
prisma/seed-sample.ts     # offline samples
src/lib/sec/              # EDGAR client, Form 4 XML parser, ingest
src/lib/prices/yahoo.ts   # swappable price provider
src/lib/queries.ts        # feed / screener / profile queries
src/app/api/              # REST handlers
src/app/(pages)           # Feed, Screener, Transaction, Insider, Company, Watches
```

---

## Legal

MIT. Not affiliated with the SEC or OpenInsider. For research/education only.
