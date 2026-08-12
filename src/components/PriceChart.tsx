"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
} from "recharts";
import { formatDate } from "@/lib/format";

export function PriceChart({
  bars,
  tradeDate,
  tradePrice,
}: {
  bars: { date: string | Date; close: number }[];
  tradeDate: string | Date;
  tradePrice?: number | null;
}) {
  if (!bars.length) {
    return (
      <div className="panel p-6 text-sm text-[var(--text-muted)]">
        No price history available (delisted or not yet synced).
      </div>
    );
  }

  const data = bars.map((b) => ({
    date: typeof b.date === "string" ? b.date.slice(0, 10) : b.date.toISOString().slice(0, 10),
    close: b.close,
  }));

  const marker =
    typeof tradeDate === "string"
      ? tradeDate.slice(0, 10)
      : new Date(tradeDate).toISOString().slice(0, 10);

  return (
    <div className="panel p-3 h-[280px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1e2a3a" strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            tick={{ fill: "#8b9bb0", fontSize: 10 }}
            minTickGap={40}
          />
          <YAxis
            domain={["auto", "auto"]}
            tick={{ fill: "#8b9bb0", fontSize: 10 }}
            width={56}
            tickFormatter={(v) => `$${v}`}
          />
          <Tooltip
            contentStyle={{
              background: "#121821",
              border: "1px solid #2a3b52",
              borderRadius: 6,
              fontSize: 12,
            }}
            labelFormatter={(l) => formatDate(String(l))}
          />
          <ReferenceLine
            x={marker}
            stroke="#f59e0b"
            strokeDasharray="4 4"
            label={{ value: "Trade", fill: "#f59e0b", fontSize: 10 }}
          />
          {tradePrice != null && (
            <ReferenceLine
              y={tradePrice}
              stroke="#3d9cf0"
              strokeDasharray="2 4"
            />
          )}
          <Line
            type="monotone"
            dataKey="close"
            stroke="#3d9cf0"
            strokeWidth={1.5}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
