import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const year = new Date().getFullYear();
  const isAdmin = user.role === "ADMIN";

  const [leaveTypes, balances, myRequests, teamRequests] = await Promise.all([
    prisma.leaveType.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.leaveBalance.findMany({
      where: { userId: user.id, year },
      include: { leaveType: true },
    }),
    prisma.leaveRequest.findMany({
      where: { employeeId: user.id },
      orderBy: { createdAt: "desc" },
      include: { leaveType: true },
      take: 20,
    }),
    isAdmin
      ? prisma.leaveRequest.findMany({
          orderBy: { createdAt: "desc" },
          include: {
            employee: { select: { id: true, name: true, employeeCode: true } },
            leaveType: true,
          },
          take: 30,
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({
    leaveTypes,
    balances,
    myRequests,
    teamRequests,
  });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const leaveTypeId = typeof body?.leaveTypeId === "string" ? body.leaveTypeId : "";
  const fromDateStr = typeof body?.fromDate === "string" ? body.fromDate : "";
  const toDateStr = typeof body?.toDate === "string" ? body.toDate : "";
  const isHalfDay = Boolean(body?.isHalfDay);
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const confirmUnpaid = Boolean(body?.confirmUnpaid);

  if (!leaveTypeId || !fromDateStr || !toDateStr || reason.length < 3) {
    return NextResponse.json(
      { error: "Leave type, dates, and reason are required" },
      { status: 400 }
    );
  }

  const fromDate = new Date(`${fromDateStr}T00:00:00.000Z`);
  const toDate = new Date(`${toDateStr}T00:00:00.000Z`);
  if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime()) || toDate < fromDate) {
    return NextResponse.json({ error: "Invalid date range" }, { status: 400 });
  }

  const overlap = await prisma.leaveRequest.findFirst({
    where: {
      employeeId: user.id,
      status: { in: ["PENDING", "APPROVED"] },
      fromDate: { lte: toDate },
      toDate: { gte: fromDate },
    },
  });

  if (overlap) {
    return NextResponse.json(
      { error: "You already have an overlapping pending or approved leave request" },
      { status: 409 }
    );
  }

  const diffDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86400000) + 1;
  const daysCount = isHalfDay && diffDays === 1 ? 0.5 : diffDays;

  const year = fromDate.getUTCFullYear();
  const balance = await prisma.leaveBalance.findUnique({
    where: {
      userId_leaveTypeId_year: {
        userId: user.id,
        leaveTypeId,
        year,
      },
    },
    include: { leaveType: true },
  });

  let unpaidOverflow = 0;
  if (balance && balance.leaveType.isPaid) {
    const remaining =
      Number(balance.allocated) + Number(balance.carriedOver) - Number(balance.used);
    if (daysCount > remaining) {
      unpaidOverflow = Math.max(0, daysCount - Math.max(0, remaining));
      if (unpaidOverflow > 0 && !confirmUnpaid) {
        return NextResponse.json(
          {
            error: `Insufficient balance (${remaining} days left). ${unpaidOverflow} day(s) will be marked Unpaid. Confirm to proceed.`,
            requiresUnpaidConfirmation: true,
            unpaidOverflow,
          },
          { status: 400 }
        );
      }
    }
  }

  const created = await prisma.leaveRequest.create({
    data: {
      employeeId: user.id,
      leaveTypeId,
      fromDate,
      toDate,
      isHalfDay,
      daysCount,
      unpaidOverflow,
      reason,
    },
    include: { leaveType: true },
  });

  return NextResponse.json({ request: created }, { status: 201 });
}

