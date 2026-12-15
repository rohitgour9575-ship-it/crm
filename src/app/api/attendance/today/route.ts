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
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: { shift: true },
  });

  let record = await prisma.attendanceRecord.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
    include: { breaks: { orderBy: { startedAt: "desc" } } },
  });

  if (!record) {
    const now = new Date();
    let isLate = false;
    if (dbUser?.shift) {
      const [h, m] = dbUser.shift.startTime.split(":").map(Number);
      const istTime = new Date(
        now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
      );
      const shiftStartMins = h * 60 + m + dbUser.shift.graceMinutes;
      const nowMins = istTime.getHours() * 60 + istTime.getMinutes();
      isLate = nowMins > shiftStartMins;
    }

    record = await prisma.attendanceRecord.create({
      data: {
        userId: user.id,
        date: today,
        checkInAt: now,
        workState: "WORKING",
        status: isLate ? "LATE" : "PRESENT",
        isLate,
      },
      include: { breaks: { orderBy: { startedAt: "desc" } } },
    });
  }

  return NextResponse.json({ record, shift: dbUser?.shift ?? null });
}

