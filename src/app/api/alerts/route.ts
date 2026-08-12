import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureDemoUser } from "@/lib/sec/ingest";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await ensureDemoUser();
  const alerts = await prisma.alert.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ alerts });
}

export async function PATCH(req: NextRequest) {
  const user = await ensureDemoUser();
  const body = (await req.json()) as { id?: string; markAllRead?: boolean };
  if (body.markAllRead) {
    await prisma.alert.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }
  if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.alert.updateMany({
    where: { id: body.id, userId: user.id },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
