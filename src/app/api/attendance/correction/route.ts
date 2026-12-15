import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const attendanceId = typeof body?.attendanceId === "string" ? body.attendanceId : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  const requestedCheckIn = body?.requestedCheckIn ? new Date(body.requestedCheckIn) : null;
  const requestedCheckOut = body?.requestedCheckOut ? new Date(body.requestedCheckOut) : null;

  if (!attendanceId || reason.length < 3) {
    return NextResponse.json(
      { error: "Attendance record and reason (min 3 chars) are required" },
      { status: 400 }
    );
  }

  const record = await prisma.attendanceRecord.findUnique({
    where: { id: attendanceId },
  });

  if (!record || record.userId !== user.id) {
    return NextResponse.json({ error: "Attendance record not found" }, { status: 404 });
  }

  const correction = await prisma.attendanceCorrection.create({
    data: {
      attendanceId: record.id,
      employeeId: user.id,
      requestedCheckIn,
      requestedCheckOut,
      reason,
    },
  });

  return NextResponse.json({ correction }, { status: 201 });
}

export async function PATCH(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const decision = body?.decision as "APPROVED" | "REJECTED" | undefined;
  const remarks = typeof body?.remarks === "string" ? body.remarks.trim() : "";

  if (!id || !decision || !["APPROVED", "REJECTED"].includes(decision)) {
    return NextResponse.json({ error: "Invalid correction decision" }, { status: 400 });
  }

  const existing = await prisma.attendanceCorrection.findUnique({
    where: { id },
    include: { attendance: true },
  });

  if (!existing || existing.status !== "PENDING") {
    return NextResponse.json({ error: "Pending correction not found" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.attendanceCorrection.update({
      where: { id },
      data: {
        status: decision,
        reviewerId: admin.id,
        reviewerRemarks: remarks || null,
        reviewedAt: new Date(),
      },
    });

    if (decision === "APPROVED") {
      await tx.attendanceRecord.update({
        where: { id: existing.attendanceId },
        data: {
          ...(existing.requestedCheckIn ? { checkInAt: existing.requestedCheckIn } : {}),
          ...(existing.requestedCheckOut ? { checkOutAt: existing.requestedCheckOut } : {}),
          adminNotes: remarks || "Approved correction request",
        },
      });
    }
  });

  await recordAuditLog({
    actorId: admin.id,
    action: `CORRECTION_${decision}`,
    entityType: "AttendanceCorrection",
    entityId: id,
    newValues: { remarks },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ success: true });
}

