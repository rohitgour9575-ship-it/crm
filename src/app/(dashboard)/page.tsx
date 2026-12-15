import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { formatISTDateTime } from "@/lib/utils/date";
import {
  OverviewAnimated,
  type OverviewCard,
} from "@/components/dashboard/overview-animated";

export default async function OverviewPage() {
  const user = await requirePageAuth();

  const isAdmin = user.role === "ADMIN";
  const isCompliance = user.role === "COMPLIANCE";

  const [
    totalLeads,
    assignedLeadsCount,
    totalClients,
    activeEmployees,
    activeServices,
    signedAgreements,
    pendingAgreements,
    recentAuditLogs,
  ] = await Promise.all([
    isAdmin ? prisma.lead.count() : Promise.resolve(0),
    prisma.lead.count({
      where: {
        assignedToId: user.id,
        status: { in: ["NEW", "INTERESTED", "CALL_BACK"] },
      },
    }),
    prisma.client.count({
      where: isAdmin || isCompliance ? {} : { assignedToId: user.id },
    }),
    isAdmin
      ? prisma.user.count({ where: { role: "CALLING_EMPLOYEE", status: "ACTIVE" } })
      : Promise.resolve(0),
    prisma.service.count({ where: { isActive: true } }),
    isAdmin || isCompliance
      ? prisma.agreement.count({ where: { status: "SIGNED" } })
      : Promise.resolve(0),
    isAdmin || isCompliance
      ? prisma.agreement.count({
          where: { status: { in: ["SENT", "DELIVERED", "VIEWED", "PENDING_SIGNATURE"] } },
        })
      : Promise.resolve(0),
    isAdmin
      ? prisma.auditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 6,
          include: {
            actor: { select: { name: true, employeeCode: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const cards: OverviewCard[] = isAdmin
    ? [
        { label: "Total Leads", value: totalLeads, icon: "Briefcase", href: "/leads", accent: "text-[#2447A8]" },
        { label: "Total Clients", value: totalClients, icon: "UserCheck", href: "/clients", accent: "text-[#0F8A6A]" },
        { label: "Calling Team", value: activeEmployees, icon: "Users", href: "/employees", accent: "text-[#C9A45C]" },
        { label: "Active Services", value: activeServices, icon: "Layers", href: "/services", accent: "text-[#2447A8]" },
      ]
    : isCompliance
    ? [
        { label: "Total Clients", value: totalClients, icon: "UserCheck", href: "/clients", accent: "text-[#0F8A6A]" },
        { label: "Signed Agreements", value: signedAgreements, icon: "FileSignature", href: "/agreements", accent: "text-[#0F8A6A]" },
        { label: "Pending Signatures", value: pendingAgreements, icon: "ShieldCheck", href: "/agreements", accent: "text-[#C9A45C]" },
        { label: "Active Services", value: activeServices, icon: "Layers", href: "/clients", accent: "text-[#2447A8]" },
      ]
    : [
        { label: "My Active Queue", value: assignedLeadsCount, icon: "PhoneCall", href: "/workspace", accent: "text-[#C9A45C]" },
        { label: "My Clients", value: totalClients, icon: "UserCheck", href: "/clients", accent: "text-[#0F8A6A]" },
        { label: "Attendance", value: "Live", icon: "CalendarCheck", href: "/attendance", accent: "text-[#2447A8]" },
        { label: "Active Services", value: activeServices, icon: "Layers", href: "/clients", accent: "text-[#2447A8]" },
      ];

  return (
    <OverviewAnimated
      firstName={user.name.split(" ")[0]}
      roleLabel={user.role.replace("_", " ")}
      employeeCode={user.employeeCode}
      cards={cards}
      isAdmin={isAdmin}
      recentAuditLogs={recentAuditLogs.map((log) => ({
        id: log.id,
        action: log.action,
        actorLabel: log.actor ? `${log.actor.name} (${log.actor.employeeCode})` : "System",
        entityType: log.entityType,
        timestamp: formatISTDateTime(log.createdAt),
      }))}
    />
  );
}
