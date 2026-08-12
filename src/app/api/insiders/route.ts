import { NextRequest, NextResponse } from "next/server";
import { searchInsiders } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  if (q) {
    const results = await searchInsiders(q, 25);
    return NextResponse.json({ results });
  }
  return NextResponse.json({ error: "Provide ?q=" }, { status: 400 });
}
