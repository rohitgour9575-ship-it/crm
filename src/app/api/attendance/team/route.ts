import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { getTodayISTDate } from "../today/route";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const today = getTodayISTDate();

  const [employees, recordsToday, leavesToday, pendingCorrections] = await Promise.all([
    prisma.user.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, name: true, employeeCode: true, role: true },
      orderBy: { name: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: { date: today },
      select: {
        id: true,
        userId: true,
        checkInAt: true,
        checkOutAt: true,
        workState: true,
        status: true,
        totalBreakMins: true,
        netWorkMins: true,
        isLate: true,
        isLongBreak: true,
      },
    }),
    prisma.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        fromDate: { lte: today },
        toDate: { gte: today },
      },
      select: { employeeId: true },
    }),
    prisma.attendanceCorrection.findMany({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      include: {
        employee: { select: { name: true, employeeCode: true } },
        attendance: { select: { date: true, checkInAt: true, checkOutAt: true } },
      },
    }),
  ]);

  const recordMap = new Map(recordsToday.map((r) => [r.userId, r]));
  const leaveSet = new Set(leavesToday.map((l) => l.employeeId));

  const board = employees.map((emp) => {
    const rec = recordMap.get(emp.id);
    const onLeave = leaveSet.has(emp.id);
    return {
      ...emp,
      workState: onLeave ? "ON_LEAVE" : rec?.workState ?? "ABSENT",
      status: onLeave ? "ON_LEAVE" : rec?.status ?? "ABSENT",
      checkInAt: rec?.checkInAt ?? null,
      checkOutAt: rec?.checkOutAt ?? null,
      totalBreakMins: rec?.totalBreakMins ?? 0,
      isLate: rec?.isLate ?? false,
      isLongBreak: rec?.isLongBreak ?? false,
    };
  });

  return NextResponse.json({ board, pendingCorrections });
}

