import { NextResponse } from "next/server";
import type { LeadStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

const RECYCLABLE_STATUSES: LeadStatus[] = [
  "NPC",
  "NO_RESPONSE",
  "NOT_REACHABLE",
  "SWITCHED_OFF",
  "BUSY",
];

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const excludeMode: "last_caller" | "all_previous_callers" =
    body?.excludeMode === "all_previous_callers"
      ? "all_previous_callers"
      : "last_caller";
  const statuses: LeadStatus[] = Array.isArray(body?.statuses) && body.statuses.length > 0
    ? body.statuses.filter((s: LeadStatus) => RECYCLABLE_STATUSES.includes(s))
    : RECYCLABLE_STATUSES;

  const result = await prisma.$transaction(async (tx) => {
    const employees = await tx.user.findMany({
      where: { role: "CALLING_EMPLOYEE", status: "ACTIVE" },
      select: { id: true, name: true, employeeCode: true },
    });

    if (employees.length === 0) {
      return { error: "No active calling employees available", status: 400 as const };
    }

    const poolLeads = await tx.lead.findMany({
      where: {
        assignedToId: null,
        isSuppressed: false,
        status: { in: statuses },
      },
      take: 500,
      include: {
        callHistory: {
          orderBy: { calledAt: "desc" },
          select: { employeeId: true },
        },
      },
    });

    let recycledCount = 0;
    let noEligibleEmployeeCount = 0;
    let empCursor = 0;
    const now = new Date();

    for (const lead of poolLeads) {
      const excludedIds = new Set<string>();
      if (excludeMode === "last_caller" && lead.callHistory.length > 0) {
        excludedIds.add(lead.callHistory[0].employeeId);
      } else if (excludeMode === "all_previous_callers") {
        lead.callHistory.forEach((c) => excludedIds.add(c.employeeId));
      }

      const eligible = employees.filter((e) => !excludedIds.has(e.id));
      if (eligible.length === 0) {
        noEligibleEmployeeCount++;
        continue;
      }

      const chosen = eligible[empCursor % eligible.length];
      empCursor++;

      await tx.lead.update({
        where: { id: lead.id },
        data: { assignedToId: chosen.id, assignedAt: now },
      });

      await tx.assignmentHistory.create({
        data: {
          leadId: lead.id,
          assignedToId: chosen.id,
          assignedById: admin.id,
          reason: `RECYCLE_${excludeMode.toUpperCase()}`,
          assignedAt: now,
        },
      });

      recycledCount++;
    }

    return {
      recycledCount,
      noEligibleEmployeeCount,
      totalEvaluated: poolLeads.length,
      status: 200 as const,
    };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await recordAuditLog({
    actorId: admin.id,
    action: "RECYCLE_LEADS",
    entityType: "Lead",
    newValues: {
      excludeMode,
      recycledCount: result.recycledCount,
      noEligibleEmployeeCount: result.noEligibleEmployeeCount,
    },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({
    recycledCount: result.recycledCount,
    noEligibleEmployeeCount: result.noEligibleEmployeeCount,
    totalEvaluated: result.totalEvaluated,
  });
}

