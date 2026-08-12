import { NextResponse } from "next/server";
import {
  buyingStreaks,
  insiderLeaderboard,
  latestFilingsTape,
  marketOverview,
  sectorHeatmap,
  tickerSentiments,
  topBuyersSellers,
  unusualTrades,
} from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  const [
    overview30,
    overview90,
    sentiments,
    sectors,
    leaders,
    topBuyers,
    topSellers,
    unusual,
    streaks,
    tape,
  ] = await Promise.all([
    marketOverview(30),
    marketOverview(90),
    tickerSentiments(90, 30),
    sectorHeatmap(90),
    insiderLeaderboard({ windowDays: 365, minPurchases: 1, limit: 20 }),
    topBuyersSellers("buy", 90, 15),
    topBuyersSellers("sell", 90, 15),
    unusualTrades(30),
    buyingStreaks(2, 15),
    latestFilingsTape(40),
  ]);

  return NextResponse.json({
    overview30,
    overview90,
    sentiments,
    sectors,
    leaders,
    topBuyers,
    topSellers,
    unusual,
    streaks,
    tape,
  });
}
