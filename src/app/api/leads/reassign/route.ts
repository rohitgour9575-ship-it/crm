import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const leadId = typeof body?.leadId === "string" ? body.leadId : "";
  const employeeId = typeof body?.employeeId === "string" ? body.employeeId : "";

  if (!leadId || !employeeId) {
    return NextResponse.json(
      { error: "leadId and employeeId are required" },
      { status: 400 }
    );
  }

  const [lead, employee] = await Promise.all([
    prisma.lead.findUnique({ where: { id: leadId } }),
    prisma.user.findUnique({ where: { id: employeeId } }),
  ]);

  if (!lead || !employee || employee.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Valid lead and active employee are required" },
      { status: 404 }
    );
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.lead.update({
      where: { id: leadId },
      data: { assignedToId: employeeId, assignedAt: now },
    }),
    prisma.assignmentHistory.create({
      data: {
        leadId,
        assignedToId: employeeId,
        assignedById: admin.id,
        reason: "MANUAL_REASSIGN",
        assignedAt: now,
      },
    }),
  ]);

  await recordAuditLog({
    actorId: admin.id,
    action: "MANUAL_REASSIGN_LEAD",
    entityType: "Lead",
    entityId: leadId,
    oldValues: { assignedToId: lead.assignedToId },
    newValues: { assignedToId: employeeId },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ success: true });
}
