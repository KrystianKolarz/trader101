/**
 * Market prices via Yahoo Finance chart API (no key required for MVP).
 * Swap this module for Polygon / Twelve Data behind the same interface.
 */

export type PricePoint = {
  date: Date;
  open?: number;
  high?: number;
  low?: number;
  close: number;
  volume?: number;
};

export type PerfHorizon = "1D" | "1W" | "1M" | "6M";

const HORIZON_DAYS: Record<PerfHorizon, number> = {
  "1D": 1,
  "1W": 7,
  "1M": 30,
  "6M": 182,
};

export async function fetchYahooDailyBars(
  ticker: string,
  from: Date,
  to: Date = new Date(),
): Promise<PricePoint[]> {
  const period1 = Math.floor(from.getTime() / 1000);
  const period2 = Math.floor(to.getTime() / 1000) + 86_400;
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}` +
    `?period1=${period1}&period2=${period2}&interval=1d&events=history`;

  const res = await fetch(url, {
    headers: {
      "User-Agent": "ShorlyInsider/0.1",
      Accept: "application/json",
    },
  });
  if (!res.ok) {
    throw new Error(`Yahoo ${ticker}: ${res.status}`);
  }
  const json = (await res.json()) as {
    chart: {
      result?: {
        timestamp?: number[];
        indicators: {
          quote: {
            open: (number | null)[];
            high: (number | null)[];
            low: (number | null)[];
            close: (number | null)[];
            volume: (number | null)[];
          }[];
        };
      }[];
      error?: unknown;
    };
  };

  const result = json.chart.result?.[0];
  if (!result?.timestamp) return [];
  const q = result.indicators.quote[0];
  const points: PricePoint[] = [];
  for (let i = 0; i < result.timestamp.length; i++) {
    const close = q.close[i];
    if (close == null) continue;
    points.push({
      date: new Date(result.timestamp[i] * 1000),
      open: q.open[i] ?? undefined,
      high: q.high[i] ?? undefined,
      low: q.low[i] ?? undefined,
      close,
      volume: q.volume[i] ?? undefined,
    });
  }
  return points;
}

function findCloseOnOrAfter(bars: PricePoint[], date: Date): PricePoint | null {
  const t = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  for (const b of bars) {
    const bt = Date.UTC(b.date.getUTCFullYear(), b.date.getUTCMonth(), b.date.getUTCDate());
    if (bt >= t) return b;
  }
  return bars[bars.length - 1] ?? null;
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}

export function computePerformance(
  bars: PricePoint[],
  tradeDate: Date,
): Partial<Record<PerfHorizon, number | null>> {
  const entry = findCloseOnOrAfter(bars, tradeDate);
  if (!entry) return { "1D": null, "1W": null, "1M": null, "6M": null };

  const out: Partial<Record<PerfHorizon, number | null>> = {};
  for (const [h, days] of Object.entries(HORIZON_DAYS) as [PerfHorizon, number][]) {
    const target = addDays(tradeDate, days);
    const bar = findCloseOnOrAfter(bars, target);
    if (!bar || entry.close === 0) {
      out[h] = null;
      continue;
    }
    // If target is in the future relative to last bar, use last bar only if enough calendar passed
    const last = bars[bars.length - 1];
    if (target > last.date && days > 1) {
      const elapsed =
        (last.date.getTime() - tradeDate.getTime()) / 86_400_000;
      if (elapsed < days * 0.8) {
        out[h] = null;
        continue;
      }
    }
    out[h] = ((bar.close - entry.close) / entry.close) * 100;
  }
  return out;
}

export async function getCurrentPrice(ticker: string): Promise<number | null> {
  const to = new Date();
  const from = new Date(to.getTime() - 7 * 86_400_000);
  try {
    const bars = await fetchYahooDailyBars(ticker, from, to);
    return bars[bars.length - 1]?.close ?? null;
  } catch {
    return null;
  }
}
