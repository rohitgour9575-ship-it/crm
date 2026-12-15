import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { ServicesClient } from "@/components/services/services-client";

export default async function ServicesPage() {
  await requirePageAuth(["ADMIN"]);
  const services = await prisma.service.findMany({ orderBy: { createdAt: "desc" } });
  const serialized = services.map((s) => ({
    ...s,
    price: Number(s.price),
    gstRate: Number(s.gstRate),
  }));
  return <ServicesClient initialServices={serialized} />;
}

