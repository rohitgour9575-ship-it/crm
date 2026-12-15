import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { getTodayISTDate } from "../../attendance/today/route";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const today = getTodayISTDate();

  const onLeave = await prisma.leaveRequest.findMany({
    where: {
      status: "APPROVED",
      fromDate: { lte: today },
      toDate: { gte: today },
    },
    select: { employeeId: true },
  });

  const leaveIds = onLeave.map((l) => l.employeeId);
  if (leaveIds.length === 0) {
    return NextResponse.json({ callbacks: [] });
  }

  const callbacks = await prisma.lead.findMany({
    where: {
      assignedToId: { in: leaveIds },
      status: "CALL_BACK",
    },
    orderBy: { callbackAt: "asc" },
    select: {
      id: true,
      leadCode: true,
      name: true,
      mobile: true,
      callbackAt: true,
      assignedTo: { select: { id: true, name: true, employeeCode: true } },
    },
  });

  return NextResponse.json({ callbacks });
}
