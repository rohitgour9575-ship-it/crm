import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { hashPassword } from "@/lib/auth/password";
import { createEmployeeSchema } from "@/lib/validators/employee";
import { recordAuditLog } from "@/lib/audit/audit";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  const employees = await prisma.user.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { employeeCode: { contains: q, mode: "insensitive" } },
            { mobile: { contains: q } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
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
      lastLoginAt: true,
      createdAt: true,
      _count: {
        select: {
          assignedLeads: true,
        },
      },
    },
  });

  return NextResponse.json({ employees });
}

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createEmployeeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid employee data" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email: data.email }, { mobile: data.mobile }] },
  });

  if (existing) {
    return NextResponse.json(
      { error: "An employee with this email or mobile already exists" },
      { status: 409 }
    );
  }

  const count = await prisma.user.count();
  const prefix =
    data.role === "ADMIN" ? "IR-ADM" : data.role === "COMPLIANCE" ? "IR-CMP" : "IR-EMP";
  const employeeCode = `${prefix}-${String(count + 1).padStart(3, "0")}`;

  const defaultShift = await prisma.shift.findFirst({ where: { isDefault: true } });
  const passwordHash = await hashPassword(data.password);

  const created = await prisma.user.create({
    data: {
      employeeCode,
      name: data.name,
      email: data.email,
      mobile: data.mobile,
      passwordHash,
      role: data.role,
      dailyLeadLimit: data.dailyLeadLimit ?? null,
      canDownloadReports: data.canDownloadReports,
      canExportLeads: data.canExportLeads,
      shiftId: defaultShift?.id ?? null,
    },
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
      createdAt: true,
    },
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "CREATE_EMPLOYEE",
    entityType: "User",
    entityId: created.id,
    newValues: { employeeCode: created.employeeCode, role: created.role },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ employee: created }, { status: 201 });
}

