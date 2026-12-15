import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { InvoicesClient } from "@/components/invoices/invoices-client";

export default async function InvoicesPage() {
  await requirePageAuth(["ADMIN"]);

  const invoices = await prisma.invoice.findMany({
    orderBy: { issuedAt: "desc" },
    take: 50,
    include: {
      client: { select: { clientCode: true, name: true, mobile: true } },
      service: { select: { name: true, durationDays: true } },
    },
  });

  const serialized = invoices.map((inv) => ({
    ...inv,
    subtotal: Number(inv.subtotal),
    taxAmount: Number(inv.taxAmount),
    totalAmount: Number(inv.totalAmount),
    paidAmount: Number(inv.paidAmount),
  }));

  return <InvoicesClient initialInvoices={serialized} />;
}

