import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const employeeIds = Array.isArray(body?.employeeIds)
    ? (body.employeeIds as string[])
    : null;
  const maxLeads =
    typeof body?.maxLeads === "number" && body.maxLeads > 0 ? body.maxLeads : 1000;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const result = await prisma.$transaction(async (tx) => {
    const employeesOnLeave = await tx.leaveRequest.findMany({
      where: {
        status: "APPROVED",
        fromDate: { lte: today },
        toDate: { gte: today },
      },
      select: { employeeId: true },
    });
    const leaveSet = new Set(employeesOnLeave.map((l) => l.employeeId));

    const candidates = await tx.user.findMany({
      where: {
        role: "CALLING_EMPLOYEE",
        status: "ACTIVE",
        ...(employeeIds && employeeIds.length > 0 ? { id: { in: employeeIds } } : {}),
      },
      select: {
        id: true,
        name: true,
        employeeCode: true,
        dailyLeadLimit: true,
      },
      orderBy: { employeeCode: "asc" },
    });

    const eligibleEmployees = candidates.filter((e) => !leaveSet.has(e.id));
    if (eligibleEmployees.length === 0) {
      return { error: "No eligible active calling employees available (check leave status)", status: 400 as const };
    }

    const unassignedLeads = await tx.lead.findMany({
      where: {
        assignedToId: null,
        isSuppressed: false,
        status: "NEW",
      },
      orderBy: { createdAt: "asc" },
      take: maxLeads,
      select: { id: true },
    });

    if (unassignedLeads.length === 0) {
      return { error: "No unassigned NEW leads available to distribute", status: 400 as const };
    }

    const countsByEmployee = new Map<string, number>();
    eligibleEmployees.forEach((e) => countsByEmployee.set(e.id, 0));

    let empIdx = 0;
    const assignments: { leadId: string; employeeId: string }[] = [];

    for (const lead of unassignedLeads) {
      let attempts = 0;
      let assigned = false;
      while (attempts < eligibleEmployees.length) {
        const emp = eligibleEmployees[empIdx % eligibleEmployees.length];
        empIdx++;
        attempts++;
        const currentCount = countsByEmployee.get(emp.id) ?? 0;
        if (emp.dailyLeadLimit === null || currentCount < emp.dailyLeadLimit) {
          countsByEmployee.set(emp.id, currentCount + 1);
          assignments.push({ leadId: lead.id, employeeId: emp.id });
          assigned = true;
          break;
        }
      }
      if (!assigned) break;
    }

    const now = new Date();
    for (const item of assignments) {
      await tx.lead.updateMany({
        where: { id: item.leadId, assignedToId: null },
        data: { assignedToId: item.employeeId, assignedAt: now },
      });
    }

    if (assignments.length > 0) {
      await tx.assignmentHistory.createMany({
        data: assignments.map((a) => ({
          leadId: a.leadId,
          assignedToId: a.employeeId,
          assignedById: admin.id,
          reason: "BULK_DISTRIBUTION",
          assignedAt: now,
        })),
      });
    }

    const breakdown = eligibleEmployees.map((e) => ({
      employeeId: e.id,
      name: e.name,
      employeeCode: e.employeeCode,
      assignedCount: countsByEmployee.get(e.id) ?? 0,
    }));

    return {
      totalAssigned: assignments.length,
      breakdown,
      status: 200 as const,
    };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await recordAuditLog({
    actorId: admin.id,
    action: "DISTRIBUTE_LEADS",
    entityType: "Lead",
    newValues: { totalAssigned: result.totalAssigned, breakdown: result.breakdown },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({
    totalAssigned: result.totalAssigned,
    breakdown: result.breakdown,
  });
}

