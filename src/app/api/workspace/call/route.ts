import { NextResponse } from "next/server";
import type { LeadStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { callLeadSchema } from "@/lib/validators/workspace";
import { recordAuditLog } from "@/lib/audit/audit";

const WORKSPACE_RETAINED_STATUSES = new Set<LeadStatus>([
  "INTERESTED",
  "CALL_BACK",
  "FREE_CALL",
  "FOLLOW_UP_PENDING",
  "CONVERTED",
]);

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["CALLING_EMPLOYEE", "ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = callLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid call update" },
      { status: 400 }
    );
  }

  const { leadId, newStatus, remarks, callbackAt } = parsed.data;
  const parsedCallback = callbackAt ? new Date(callbackAt) : null;

  const lead = await prisma.lead.findUnique({ where: { id: leadId } });
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }

  if (user.role === "CALLING_EMPLOYEE" && lead.assignedToId !== user.id) {
    return NextResponse.json(
      { error: "You can only update leads assigned to you" },
      { status: 403 }
    );
  }

  const now = new Date();
  const shouldSuppress =
    newStatus === "NOT_INTERESTED" || newStatus === "INVALID_NUMBER";
  const staysInWorkspace = WORKSPACE_RETAINED_STATUSES.has(newStatus);

  const result = await prisma.$transaction(async (tx) => {
    // 1. Immutable CallHistory record
    const callRecord = await tx.callHistory.create({
      data: {
        leadId: lead.id,
        employeeId: user.id,
        previousStatus: lead.status,
        newStatus,
        remarks: remarks || null,
        callbackAt: parsedCallback,
        calledAt: now,
      },
    });

    // 2. Suppression if NOT_INTERESTED or INVALID_NUMBER
    if (shouldSuppress) {
      await tx.suppressionList.upsert({
        where: { mobile: lead.mobile },
        update: { reason: newStatus },
        create: {
          mobile: lead.mobile,
          email: lead.email,
          reason: newStatus,
          source: "SYSTEM",
        },
      });
    }

    // 3. Convert to Client if CONVERTED
    let convertedClientId = lead.convertedClientId;
    if (newStatus === "CONVERTED" && !convertedClientId) {
      const existingClient = await tx.client.findUnique({
        where: { mobile: lead.mobile },
      });
      if (existingClient) {
        convertedClientId = existingClient.id;
      } else {
        const clientCount = await tx.client.count();
        const clientCode = `CL-${String(clientCount + 1).padStart(6, "0")}`;
        const client = await tx.client.create({
          data: {
            clientCode,
            name: lead.name,
            mobile: lead.mobile,
            alternateMobile: lead.alternateMobile,
            email: lead.email,
            address: lead.address,
            city: lead.city,
            state: lead.state,
            pin: lead.pin,
            panEncrypted: lead.panEncrypted,
            panHash: lead.panHash,
            panMasked: lead.panMasked,
            assignedToId: user.id,
            remarks: remarks || lead.remarks,
          },
        });
        convertedClientId = client.id;
      }
    }

    // 4. Update Lead (move to Admin Pool if status leaves workspace)
    const updatedLead = await tx.lead.update({
      where: { id: lead.id },
      data: {
        status: newStatus,
        remarks: remarks || lead.remarks,
        lastCallAt: now,
        callbackAt: newStatus === "CALL_BACK" ? parsedCallback : null,
        attemptCount: { increment: 1 },
        isSuppressed: shouldSuppress ? true : lead.isSuppressed,
        suppressionReason: shouldSuppress ? newStatus : lead.suppressionReason,
        assignedToId: staysInWorkspace ? lead.assignedToId : null,
        convertedClientId,
      },
    });

    return { callRecord, updatedLead, movedToAdminPool: !staysInWorkspace };
  });

  await recordAuditLog({
    actorId: user.id,
    action: "LOG_CALL",
    entityType: "Lead",
    entityId: lead.id,
    oldValues: { status: lead.status },
    newValues: { status: newStatus, movedToAdminPool: result.movedToAdminPool },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json(result);
}

