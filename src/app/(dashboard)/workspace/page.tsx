import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { WorkspaceClient } from "@/components/workspace/workspace-client";

export default async function WorkspacePage() {
  const user = await requirePageAuth(["CALLING_EMPLOYEE", "ADMIN"]);
  const now = new Date();

  const leads = await prisma.lead.findMany({
    where: {
      assignedToId: user.id,
      isSuppressed: false,
      status: {
        in: ["NEW", "INTERESTED", "CALL_BACK", "FOLLOW_UP_PENDING", "CONVERTED"],
      },
    },
    orderBy: [{ callbackAt: "asc" }, { assignedAt: "desc" }],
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
      remarks: true,
      callbackAt: true,
      lastCallAt: true,
      attemptCount: true,
      callHistory: {
        orderBy: { calledAt: "desc" },
        take: 10,
        select: {
          id: true,
          previousStatus: true,
          newStatus: true,
          remarks: true,
          callbackAt: true,
          calledAt: true,
          employee: { select: { name: true, employeeCode: true } },
        },
      },
    },
  });

  return (
    <WorkspaceClient
      initialData={{
        newLeads: leads.filter((l) => l.status === "NEW"),
        activeList: leads
          .filter((l) => l.status === "INTERESTED" || l.status === "CALL_BACK")
          .map((l) => ({
            ...l,
            isOverdue: Boolean(
              l.status === "CALL_BACK" && l.callbackAt && l.callbackAt < now
            ),
          })),
        followUps: leads.filter((l) => l.status === "FOLLOW_UP_PENDING"),
        converted: leads.filter((l) => l.status === "CONVERTED"),
      }}
    />
  );
}

