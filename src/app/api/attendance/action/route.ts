import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { getTodayISTDate } from "../today/route";

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const rawAction = body?.action as
    | "START_WORK"
    | "START_BREAK"
    | "END_BREAK"
    | "END_WORK"
    | "CHECK_OUT"
    | undefined;

  const action = rawAction === "END_WORK" ? "CHECK_OUT" : rawAction;

  if (!action || !["START_WORK", "START_BREAK", "END_BREAK", "CHECK_OUT"].includes(action)) {
    return NextResponse.json({ error: "Invalid attendance action" }, { status: 400 });
  }

  const today = getTodayISTDate();
  const now = new Date();

  if (action === "START_WORK") {
    const existing = await prisma.attendanceRecord.findUnique({
      where: { userId_date: { userId: user.id, date: today } },
      include: { breaks: { orderBy: { startedAt: "desc" } } },
    });
    if (existing) {
      return NextResponse.json({ record: existing });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { shift: true },
    });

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

    const created = await prisma.attendanceRecord.create({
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

    return NextResponse.json({ record: created });
  }

  const record = await prisma.attendanceRecord.findUnique({
    where: { userId_date: { userId: user.id, date: today } },
    include: {
      breaks: { orderBy: { startedAt: "desc" } },
      user: { include: { shift: true } },
    },
  });

  if (!record) {
    return NextResponse.json(
      { error: "Please click Start Work first" },
      { status: 404 }
    );
  }

  if (action === "START_BREAK") {
    if (record.workState !== "WORKING") {
      return NextResponse.json(
        { error: "You can only start a break while working" },
        { status: 400 }
      );
    }

    await prisma.$transaction([
      prisma.attendanceBreak.create({
        data: { attendanceId: record.id, startedAt: now },
      }),
      prisma.attendanceRecord.update({
        where: { id: record.id },
        data: { workState: "ON_BREAK" },
      }),
    ]);
  } else if (action === "END_BREAK") {
    if (record.workState !== "ON_BREAK") {
      return NextResponse.json(
        { error: "You are not currently on a break" },
        { status: 400 }
      );
    }

    const openBreak = record.breaks.find((b) => !b.endedAt);
    const breakMins = openBreak
      ? Math.max(1, Math.round((now.getTime() - openBreak.startedAt.getTime()) / 60000))
      : 0;
    const newTotalBreak = record.totalBreakMins + breakMins;
    const maxBreak = record.user.shift?.maxBreakMinutes ?? 60;

    await prisma.$transaction([
      ...(openBreak
        ? [
            prisma.attendanceBreak.update({
              where: { id: openBreak.id },
              data: { endedAt: now, durationMins: breakMins },
            }),
          ]
        : []),
      prisma.attendanceRecord.update({
        where: { id: record.id },
        data: {
          workState: "WORKING",
          totalBreakMins: newTotalBreak,
          isLongBreak: newTotalBreak > maxBreak,
        },
      }),
    ]);
  } else if (action === "CHECK_OUT") {
    if (record.workState === "CHECKED_OUT") {
      return NextResponse.json(
        { error: "Already checked out for today" },
        { status: 400 }
      );
    }

    let extraBreakMins = 0;
    const openBreak = record.breaks.find((b) => !b.endedAt);
    if (openBreak) {
      extraBreakMins = Math.max(
        1,
        Math.round((now.getTime() - openBreak.startedAt.getTime()) / 60000)
      );
      await prisma.attendanceBreak.update({
        where: { id: openBreak.id },
        data: { endedAt: now, durationMins: extraBreakMins },
      });
    }

    const totalBreakMins = record.totalBreakMins + extraBreakMins;
    const totalLoggedMins = record.checkInAt
      ? Math.max(0, Math.round((now.getTime() - record.checkInAt.getTime()) / 60000))
      : 0;
    const netWorkMins = Math.max(0, totalLoggedMins - totalBreakMins);

    const halfDayMins = Number(record.user.shift?.halfDayMinHours ?? 4) * 60;
    const fullDayMins = Number(record.user.shift?.fullDayMinHours ?? 8) * 60;

    let status = record.status;
    if (netWorkMins < halfDayMins) {
      status = "ABSENT";
    } else if (netWorkMins < fullDayMins) {
      status = "HALF_DAY";
    }

    await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        checkOutAt: now,
        workState: "CHECKED_OUT",
        totalBreakMins,
        netWorkMins,
        status,
        isEarlyLogout: netWorkMins < fullDayMins,
      },
    });
  }

  const updated = await prisma.attendanceRecord.findUnique({
    where: { id: record.id },
    include: { breaks: { orderBy: { startedAt: "desc" } } },
  });

  return NextResponse.json({ record: updated });
}

