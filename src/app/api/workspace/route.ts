import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["CALLING_EMPLOYEE", "ADMIN"]);
  if (errorResponse) return errorResponse;

  const now = new Date();

  const [leads, callBreakdown] = await Promise.all([
    prisma.lead.findMany({
      where: {
        assignedToId: user.id,
        isSuppressed: false,
        status: {
          in: ["NEW", "INTERESTED", "CALL_BACK", "FREE_CALL", "FOLLOW_UP_PENDING", "CONVERTED"],
        },
      },
      orderBy: [{ callbackAt: "asc" }, { assignedAt: "desc" }],
      select: {
        id: true,
        leadCode: true,
        name: true,
        mobile: true,
        email: true,
        city: true,
        state: true,
        panMasked: true,
        status: true,
        remarks: true,
        callbackAt: true,
        lastCallAt: true,
        attemptCount: true,
        callHistory: {
          orderBy: { calledAt: "desc" },
          take: 10,
          select: {
            id: true,
            previousStatus: true,
            newStatus: true,
            remarks: true,
            callbackAt: true,
            calledAt: true,
            employee: { select: { name: true, employeeCode: true } },
          },
        },
      },
    }),
    prisma.callHistory.groupBy({
      by: ["newStatus"],
      where: { employeeId: user.id },
      _count: { _all: true },
    }),
  ]);

  const newLeads = leads.filter((l) => l.status === "NEW");
  const activeList = leads
    .filter((l) => l.status === "INTERESTED" || l.status === "CALL_BACK")
    .map((l) => ({
      ...l,
      isOverdue: Boolean(
        l.status === "CALL_BACK" && l.callbackAt && l.callbackAt < now
      ),
    }));
  const freeCalls = leads.filter((l) => l.status === "FREE_CALL");
  const followUps = leads.filter((l) => l.status === "FOLLOW_UP_PENDING");
  const converted = leads.filter((l) => l.status === "CONVERTED");

  const statusCounts: Record<string, number> = {};
  callBreakdown.forEach((b) => {
    statusCounts[b.newStatus] = b._count._all;
  });

  return NextResponse.json({
    newLeads,
    activeList,
    freeCalls,
    followUps,
    converted,
    statusCounts,
  });
}
