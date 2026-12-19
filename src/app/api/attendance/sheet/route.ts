import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get("month"); // YYYY-MM
  const employeeId = searchParams.get("employeeId") ?? "";

  const now = new Date();
  const year = monthParam ? Number(monthParam.split("-")[0]) : now.getFullYear();
  const month = monthParam ? Number(monthParam.split("-")[1]) : now.getMonth() + 1;

  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  const [records, employees] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: {
        date: { gte: start, lte: end },
        ...(employeeId ? { userId: employeeId } : {}),
      },
      orderBy: [{ date: "desc" }, { user: { name: "asc" } }],
      include: {
        user: { select: { id: true, name: true, employeeCode: true, role: true } },
      },
    }),
    prisma.user.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, name: true, employeeCode: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return NextResponse.json({
    records,
    employees,
    month: `${year}-${String(month).padStart(2, "0")}`,
  });
}
