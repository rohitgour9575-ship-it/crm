import { NextResponse } from "next/server";
import type { PaymentMode } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const amount = Number(body?.amount);
  const mode = (body?.mode ?? "UPI") as PaymentMode;
  const transactionRef =
    typeof body?.transactionRef === "string" ? body.transactionRef.trim() : null;

  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "Valid payment amount is required" }, { status: 400 });
  }

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: { service: true, subscription: true },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const newPaid = Number(invoice.paidAmount) + amount;
  const total = Number(invoice.totalAmount);
  const nextStatus = newPaid >= total ? "PAID" : "PARTIAL";
  const now = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        clientId: invoice.clientId,
        amount,
        mode,
        transactionRef,
        status: nextStatus,
        paidAt: now,
      },
    });

    const inv = await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: newPaid,
        paymentStatus: nextStatus,
      },
    });

    // Service activates ONLY after full authorized payment confirmation
    if (nextStatus === "PAID" && invoice.subscription) {
      const expiry = new Date(
        now.getTime() + invoice.service.durationDays * 86400000
      );
      await tx.clientService.update({
        where: { id: invoice.subscription.id },
        data: {
          status: "ACTIVE",
          activationDate: now,
          expiryDate: expiry,
        },
      });
    }

    return inv;
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "RECORD_PAYMENT",
    entityType: "Invoice",
    entityId: invoice.id,
    newValues: { amount, mode, paymentStatus: nextStatus },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ invoice: updated });
}

