import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const [leadCounts, revenueAgg, employees] = await Promise.all([
    prisma.lead.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.invoice.aggregate({
      where: { paymentStatus: "PAID" },
      _sum: { totalAmount: true },
      _count: { _all: true },
    }),
    prisma.user.findMany({
      where: { role: "CALLING_EMPLOYEE", status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        employeeCode: true,
        _count: {
          select: {
            assignedLeads: true,
            callHistories: true,
            clients: true,
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    leadCounts: leadCounts.map((l) => ({ status: l.status, count: l._count._all })),
    totalRevenue: Number(revenueAgg._sum.totalAmount ?? 0),
    paidInvoicesCount: revenueAgg._count._all,
    employees: employees.map((e) => ({
      id: e.id,
      name: e.name,
      employeeCode: e.employeeCode,
      assignedLeads: e._count.assignedLeads,
      callsMade: e._count.callHistories,
      conversions: e._count.clients,
    })),
  });
}

