import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const holidays = await prisma.holiday.findMany({
    orderBy: { date: "asc" },
  });
  return NextResponse.json({ holidays });
}

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const dateStr = typeof body?.date === "string" ? body.date : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";

  if (!dateStr || !name) {
    return NextResponse.json({ error: "Date and holiday name are required" }, { status: 400 });
  }

  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const holiday = await prisma.holiday.upsert({
    where: { date },
    update: { name },
    create: { date, name },
  });

  return NextResponse.json({ holiday }, { status: 201 });
}
