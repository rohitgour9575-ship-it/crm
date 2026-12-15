export interface InvoicePdfData {
  invoiceNumber: string;
  issuedAt: string;
  clientName: string;
  clientCode: string;
  clientMobile: string;
  clientEmail?: string | null;
  clientAddress?: string | null;
  serviceName: string;
  durationDays: number;
  subtotal: string;
  taxAmount: string;
  totalAmount: string;
  paidAmount: string;
  paymentStatus: string;
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

export function generateInvoicePdfBuffer(data: InvoicePdfData): Buffer {
  const lines = [
    "INTAKE RESEARCH - TAX INVOICE",
    "------------------------------------------------------------",
    `Invoice No: ${data.invoiceNumber}`,
    `Issued Date (IST): ${data.issuedAt}`,
    `Payment Status: ${data.paymentStatus}`,
    "",
    "BILLED TO:",
    `Client: ${data.clientName} (${data.clientCode})`,
    `Mobile: ${data.clientMobile}`,
    ...(data.clientEmail ? [`Email: ${data.clientEmail}`] : []),
    ...(data.clientAddress ? [`Address: ${data.clientAddress}`] : []),
    "",
    "SERVICE DETAILS:",
    `Service: ${data.serviceName} (${data.durationDays} Days)`,
    `Subtotal: INR ${data.subtotal}`,
    `GST / Tax: INR ${data.taxAmount}`,
    `Total Amount: INR ${data.totalAmount}`,
    `Paid Amount: INR ${data.paidAmount}`,
    "------------------------------------------------------------",
    "Thank you for choosing Intake Research.",
  ];

  const textOps = lines
    .map((line, idx) => {
      const y = 760 - idx * 20;
      const fontSize = idx === 0 ? 14 : 10;
      return `BT /F1 ${fontSize} Tf 50 ${y} Td (${escapePdfText(line)}) Tj ET`;
    })
    .join("\n");

  const streamContent = `${textOps}\n`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, "utf8")} >> stream\n${streamContent}endstream\nendobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf8");
}

