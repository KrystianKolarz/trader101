import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureDemoUser } from "@/lib/sec/ingest";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await ensureDemoUser();
  const watches = await prisma.watch.findMany({
    where: { userId: user.id },
    include: {
      insider: true,
      company: true,
      transaction: { include: { company: true, insider: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const alerts = await prisma.alert.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json({ user, watches, alerts });
}

export async function POST(req: NextRequest) {
  const user = await ensureDemoUser();
  const body = (await req.json()) as {
    type: "person" | "ticker" | "transaction";
    insiderId?: string;
    companyId?: string;
    transactionId?: string;
    label?: string;
    rules?: Record<string, unknown>;
  };

  if (!["person", "ticker", "transaction"].includes(body.type)) {
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  }

  const watch = await prisma.watch.create({
    data: {
      userId: user.id,
      type: body.type,
      insiderId: body.insiderId,
      companyId: body.companyId,
      transactionId: body.transactionId,
      label: body.label,
      rulesJson: JSON.stringify(body.rules ?? {}),
    },
  });

  // Immediate ack alert
  await prisma.alert.create({
    data: {
      userId: user.id,
      watchId: watch.id,
      title: `Watching ${body.type}`,
      body: body.label || `You are now watching this ${body.type}.`,
      payloadJson: JSON.stringify({ watchId: watch.id }),
    },
  });

  return NextResponse.json({ watch }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const user = await ensureDemoUser();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await prisma.watch.deleteMany({ where: { id, userId: user.id } });
  return NextResponse.json({ ok: true });
}
