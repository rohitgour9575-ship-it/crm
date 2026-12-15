import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const action = body?.action as "CANCEL" | "APPROVE" | "REJECT" | undefined;
  const remarks = typeof body?.remarks === "string" ? body.remarks.trim() : "";

  const leave = await prisma.leaveRequest.findUnique({
    where: { id },
    include: { leaveType: true },
  });

  if (!leave) {
    return NextResponse.json({ error: "Leave request not found" }, { status: 404 });
  }

  if (action === "CANCEL") {
    if (leave.employeeId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (leave.status !== "PENDING") {
      return NextResponse.json(
        { error: "Only pending leave requests can be cancelled directly; contact Admin" },
        { status: 400 }
      );
    }
    const updated = await prisma.leaveRequest.update({
      where: { id },
      data: { status: "CANCELLED" },
    });
    return NextResponse.json({ request: updated });
  }

  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  if (!action || !["APPROVE", "REJECT"].includes(action) || leave.status !== "PENDING") {
    return NextResponse.json({ error: "Invalid leave decision" }, { status: 400 });
  }

  const nextStatus = action === "APPROVE" ? "APPROVED" : "REJECTED";
  const year = leave.fromDate.getUTCFullYear();

  await prisma.$transaction(async (tx) => {
    await tx.leaveRequest.update({
      where: { id },
      data: {
        status: nextStatus,
        reviewerId: user.id,
        reviewerRemarks: remarks || null,
        reviewedAt: new Date(),
      },
    });

    if (nextStatus === "APPROVED" && leave.leaveType.isPaid) {
      const paidDays = Math.max(
        0,
        Number(leave.daysCount) - Number(leave.unpaidOverflow)
      );
      if (paidDays > 0) {
        await tx.leaveBalance.updateMany({
          where: {
            userId: leave.employeeId,
            leaveTypeId: leave.leaveTypeId,
            year,
          },
          data: { used: { increment: paidDays } },
        });
      }
    }

    await tx.notification.create({
      data: {
        userId: leave.employeeId,
        title: `Leave ${nextStatus.toLowerCase()}`,
        body: `Your ${leave.leaveType.name} leave request was ${nextStatus.toLowerCase()}.${
          remarks ? ` Remarks: ${remarks}` : ""
        }`,
        link: "/attendance",
      },
    });
  });

  await recordAuditLog({
    actorId: user.id,
    action: `LEAVE_${nextStatus}`,
    entityType: "LeaveRequest",
    entityId: id,
    newValues: { remarks },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ success: true });
}

