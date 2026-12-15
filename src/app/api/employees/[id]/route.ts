import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { updateEmployeeSchema } from "@/lib/validators/employee";
import { recordAuditLog } from "@/lib/audit/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = updateEmployeeSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload" },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Employee not found" }, { status: 404 });
  }

  if (id === admin.id && parsed.data.status && parsed.data.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "You cannot deactivate your own Admin account" },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id },
    data: parsed.data,
    select: {
      id: true,
      employeeCode: true,
      name: true,
      email: true,
      mobile: true,
      role: true,
      status: true,
      dailyLeadLimit: true,
      canDownloadReports: true,
      canExportLeads: true,
    },
  });

  if (parsed.data.status && parsed.data.status !== "ACTIVE") {
    await prisma.session.deleteMany({ where: { userId: id } });
  }

  await recordAuditLog({
    actorId: admin.id,
    action: "UPDATE_EMPLOYEE",
    entityType: "User",
    entityId: id,
    oldValues: { role: existing.role, status: existing.status },
    newValues: parsed.data,
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ employee: updated });
}

