import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export function getTodayISTDate(): Date {
  const now = new Date();
  const istStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${istStr}T00:00:00.000Z`);
}

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const today = getTodayISTDate();
  const [dbUser, record] = await Promise.all([
    prisma.user.findUnique({
      where: { id: user.id },
      include: { shift: true },
    }),
    prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      include: { breaks: { orderBy: { startedAt: "desc" } } },
    }),
  ]);

  return NextResponse.json({ record, shift: dbUser?.shift ?? null });
}
