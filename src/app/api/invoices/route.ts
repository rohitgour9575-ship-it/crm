import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const invoices = await prisma.invoice.findMany({
    orderBy: { issuedAt: "desc" },
    take: 50,
    include: {
      client: { select: { id: true, clientCode: true, name: true, mobile: true } },
      service: { select: { id: true, name: true, durationDays: true } },
      payments: { orderBy: { paidAt: "desc" } },
    },
  });

  return NextResponse.json({ invoices });
}

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const clientId = typeof body?.clientId === "string" ? body.clientId : "";
  const serviceId = typeof body?.serviceId === "string" ? body.serviceId : "";

  if (!clientId || !serviceId) {
    return NextResponse.json(
      { error: "clientId and serviceId are required" },
      { status: 400 }
    );
  }

  const [client, service] = await Promise.all([
    prisma.client.findUnique({ where: { id: clientId } }),
    prisma.service.findUnique({ where: { id: serviceId } }),
  ]);

  if (!client || !service || !service.isActive) {
    return NextResponse.json(
      { error: "Valid client and active service are required" },
      { status: 404 }
    );
  }

  const subtotal = Number(service.price);
  const taxAmount = service.gstApplicable
    ? Math.round(subtotal * (Number(service.gstRate) / 100) * 100) / 100
    : 0;
  const totalAmount = subtotal + taxAmount;
  const year = new Date().getFullYear();

  const invoice = await prisma.$transaction(async (tx) => {
    const count = await tx.invoice.count();
    const invoiceNumber = `INV-${year}-${String(count + 1).padStart(5, "0")}`;

    const inv = await tx.invoice.create({
      data: {
        invoiceNumber,
        clientId: client.id,
        serviceId: service.id,
        subtotal,
        taxAmount,
        totalAmount,
        paymentStatus: "PENDING",
      },
      include: {
        client: { select: { clientCode: true, name: true } },
        service: { select: { name: true, durationDays: true } },
      },
    });

    await tx.clientService.create({
      data: {
        clientId: client.id,
        serviceId: service.id,
        invoiceId: inv.id,
        status: "PENDING_PAYMENT",
      },
    });

    return inv;
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "CREATE_INVOICE",
    entityType: "Invoice",
    entityId: invoice.id,
    newValues: { invoiceNumber: invoice.invoiceNumber, totalAmount },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ invoice }, { status: 201 });
}

