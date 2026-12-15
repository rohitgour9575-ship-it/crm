import { Download } from "lucide-react";
import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export default async function ReportsPage() {
  await requirePageAuth(["ADMIN"]);

  const [leadCounts, revenueAgg, employees] = await Promise.all([
    prisma.lead.groupBy({ by: ["status"], _count: { _all: true } }),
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
          select: { assignedLeads: true, callHistories: true, clients: true },
        },
      },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Analytics &amp; Reports
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Revenue, lead funnel, and employee-wise performance.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <a
            href="/api/reports/export?format=pdf"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-muted)]"
          >
            <Download className="h-4 w-4 text-[#B3364A]" />
            Export PDF
          </a>
          <a
            href="/api/reports/export?format=xlsx"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C9A45C] px-4 py-2 text-sm font-semibold text-[#0A1A33]"
          >
            <Download className="h-4 w-4" />
            Export Excel
          </a>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
            Collected Revenue
          </p>
          <p className="font-display mt-2 text-3xl font-semibold tabular-nums text-[#0F8A6A]">
            ₹{Number(revenueAgg._sum.totalAmount ?? 0).toLocaleString("en-IN")}
          </p>
          <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
            {revenueAgg._count._all} paid invoice(s)
          </p>
        </div>
        {leadCounts.slice(0, 3).map((lc) => (
          <div
            key={lc.status}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
          >
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
              {lc.status.replace(/_/g, " ")}
            </p>
            <p className="font-display mt-2 text-3xl font-semibold tabular-nums">
              {lc._count._all}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Employee</th>
              <th className="px-5 py-3 font-medium">Assigned Leads</th>
              <th className="px-5 py-3 font-medium">Calls Logged</th>
              <th className="px-5 py-3 font-medium">Conversions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {employees.map((emp) => (
              <tr key={emp.id}>
                <td className="px-5 py-3.5 font-medium">
                  {emp.name}{" "}
                  <span className="text-xs text-[var(--text-muted)]">({emp.employeeCode})</span>
                </td>
                <td className="px-5 py-3.5 tabular-nums">{emp._count.assignedLeads}</td>
                <td className="px-5 py-3.5 tabular-nums">{emp._count.callHistories}</td>
                <td className="px-5 py-3.5 tabular-nums font-semibold text-[#0F8A6A]">
                  {emp._count.clients}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

