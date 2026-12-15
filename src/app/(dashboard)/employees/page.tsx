import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { EmployeesClient } from "@/components/employees/employees-client";

export default async function EmployeesPage() {
  await requirePageAuth(["ADMIN"]);

  const employees = await prisma.user.findMany({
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
      _count: { select: { assignedLeads: true } },
    },
  });

  return <EmployeesClient initialEmployees={employees} />;
}

