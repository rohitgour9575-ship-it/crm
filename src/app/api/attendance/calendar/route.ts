import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get("month"); // YYYY-MM
  const now = new Date();
  const year = monthParam ? Number(monthParam.split("-")[0]) : now.getFullYear();
  const month = monthParam ? Number(monthParam.split("-")[1]) : now.getMonth() + 1;

  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  const [records, holidays] = await Promise.all([
    prisma.attendanceRecord.findMany({
      where: {
        userId: user.id,
        date: { gte: start, lte: end },
      },
      orderBy: { date: "asc" },
      select: {
        id: true,
        date: true,
        status: true,
        netWorkMins: true,
        totalBreakMins: true,
        isLate: true,
      },
    }),
    prisma.holiday.findMany({
      where: { date: { gte: start, lte: end } },
    }),
  ]);

  return NextResponse.json({ records, holidays, year, month });
}
