import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { TicketsClient } from "@/components/tickets/tickets-client";

export default async function TicketsPage() {
  const user = await requirePageAuth(["ADMIN", "CALLING_EMPLOYEE"]);

  const [tickets, clients] = await Promise.all([
    prisma.supportTicket.findMany({
      where: user.role === "CALLING_EMPLOYEE" ? { assignedToId: user.id } : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { client: { select: { clientCode: true, name: true } } },
    }),
    prisma.client.findMany({
      where: user.role === "CALLING_EMPLOYEE" ? { assignedToId: user.id } : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { id: true, clientCode: true, name: true },
    }),
  ]);

  return <TicketsClient initialTickets={tickets} clients={clients} />;
}

