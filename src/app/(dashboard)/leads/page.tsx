import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { LeadsClient } from "@/components/leads/leads-client";

export default async function LeadsPage() {
  await requirePageAuth(["ADMIN"]);

  const [leads, imports] = await Promise.all([
    prisma.lead.findMany({
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        leadCode: true,
        name: true,
        mobile: true,
        email: true,
        city: true,
        state: true,
        panMasked: true,
        status: true,
        attemptCount: true,
        createdAt: true,
        assignedTo: { select: { id: true, name: true, employeeCode: true } },
      },
    }),
    prisma.leadImport.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { uploadedBy: { select: { name: true, employeeCode: true } } },
    }),
  ]);

  return <LeadsClient initialLeads={leads} initialImports={imports} />;
}

