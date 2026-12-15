import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { AgreementsClient } from "@/components/agreements/agreements-client";

export default async function AgreementsPage() {
  const user = await requirePageAuth(["ADMIN", "COMPLIANCE"]);

  const [agreements, clients] = await Promise.all([
    prisma.agreement.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        client: { select: { id: true, clientCode: true, name: true, mobile: true } },
      },
    }),
    user.role === "ADMIN"
      ? prisma.client.findMany({
          orderBy: { createdAt: "desc" },
          take: 50,
          select: { id: true, clientCode: true, name: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <AgreementsClient
      initialAgreements={agreements}
      clients={clients}
      isAdmin={user.role === "ADMIN"}
    />
  );
}

