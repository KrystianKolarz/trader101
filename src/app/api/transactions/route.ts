import { NextRequest, NextResponse } from "next/server";
import { queryTransactions, type ScreenerFilters } from "@/lib/queries";

export const dynamic = "force-dynamic";

function parseDate(v: string | null): Date | undefined {
  if (!v) return undefined;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const filters: ScreenerFilters = {
    tickers: sp.get("tickers")?.split(",").filter(Boolean),
    insiderName: sp.get("insider") || undefined,
    tradeTypes: sp.get("types")?.split(",").filter(Boolean),
    title: sp.get("title") || undefined,
    filingFrom: parseDate(sp.get("filingFrom")),
    filingTo: parseDate(sp.get("filingTo")),
    tradeFrom: parseDate(sp.get("tradeFrom")),
    tradeTo: parseDate(sp.get("tradeTo")),
    maxFilingDelay: sp.get("maxDelay") ? Number(sp.get("maxDelay")) : undefined,
    minValue: sp.get("minValue") ? Number(sp.get("minValue")) : undefined,
    maxValue: sp.get("maxValue") ? Number(sp.get("maxValue")) : undefined,
    minPrice: sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined,
    maxPrice: sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined,
    minDeltaOwn: sp.get("minDelta") ? Number(sp.get("minDelta")) : undefined,
    maxDeltaOwn: sp.get("maxDelta") ? Number(sp.get("maxDelta")) : undefined,
    sector: sp.get("sector") || undefined,
    industry: sp.get("industry") || undefined,
    excludeDerivatives: sp.get("noDeriv") === "1",
    sort: (sp.get("sort") as ScreenerFilters["sort"]) || "filingDate",
    order: (sp.get("order") as "asc" | "desc") || "desc",
    page: sp.get("page") ? Number(sp.get("page")) : 1,
    pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : 50,
  };

  const result = await queryTransactions(filters);
  return NextResponse.json(result);
}
