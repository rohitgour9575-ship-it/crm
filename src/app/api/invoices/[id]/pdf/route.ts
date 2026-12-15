import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { generateInvoicePdfBuffer } from "@/lib/pdf/invoice-template";
import { formatISTDate } from "@/lib/utils/date";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      client: true,
      service: true,
    },
  });

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const pdfBuffer = generateInvoicePdfBuffer({
    invoiceNumber: invoice.invoiceNumber,
    issuedAt: formatISTDate(invoice.issuedAt),
    clientName: invoice.client.name,
    clientCode: invoice.client.clientCode,
    clientMobile: invoice.client.mobile,
    clientEmail: invoice.client.email,
    clientAddress: invoice.client.address,
    serviceName: invoice.service.name,
    durationDays: invoice.service.durationDays,
    subtotal: Number(invoice.subtotal).toFixed(2),
    taxAmount: Number(invoice.taxAmount).toFixed(2),
    totalAmount: Number(invoice.totalAmount).toFixed(2),
    paidAmount: Number(invoice.paidAmount).toFixed(2),
    paymentStatus: invoice.paymentStatus,
  });

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
    },
  });
}

