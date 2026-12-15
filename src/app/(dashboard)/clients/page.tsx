import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { ClientsClient } from "@/components/clients/clients-client";

export default async function ClientsPage() {
  const user = await requirePageAuth();

  const [clients, services] = await Promise.all([
    prisma.client.findMany({
      where: user.role === "CALLING_EMPLOYEE" ? { assignedToId: user.id } : undefined,
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        clientCode: true,
        name: true,
        mobile: true,
        email: true,
        city: true,
        state: true,
        panMasked: true,
        status: true,
        subscriptions: {
          orderBy: { createdAt: "desc" },
          take: 3,
          include: { service: { select: { name: true, durationDays: true } } },
        },
      },
    }),
    prisma.service.findMany({
      where: { isActive: true },
      select: { id: true, name: true, price: true, durationDays: true },
    }),
  ]);

  return (
    <ClientsClient
      initialClients={clients}
      services={services.map((s) => ({ ...s, price: Number(s.price) }))}
      isAdmin={user.role === "ADMIN"}
    />
  );
}

