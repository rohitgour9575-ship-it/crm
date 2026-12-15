import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const format = searchParams.get("format") === "pdf" ? "pdf" : "xlsx";

  const employees = await prisma.user.findMany({
    where: { role: "CALLING_EMPLOYEE" },
    select: {
      employeeCode: true,
      name: true,
      status: true,
      _count: {
        select: {
          assignedLeads: true,
          callHistories: true,
          clients: true,
        },
      },
    },
  });

  if (format === "pdf") {
    const lines = [
      "INTAKE RESEARCH - EMPLOYEE PERFORMANCE REPORT",
      "------------------------------------------------------------",
      ...employees.map(
        (e) =>
          `${e.employeeCode} ${e.name} | Assigned: ${e._count.assignedLeads} | Calls: ${e._count.callHistories} | Conversions: ${e._count.clients}`
      ),
    ];
    const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
    const ops = lines.map((l, i) => `BT /F1 ${i === 0 ? 13 : 9} Tf 40 ${790 - i * 18} Td (${esc(l)}) Tj ET`).join("\n") + "\n";
    const objs = [
      "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
      "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
      "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
      `4 0 obj << /Length ${Buffer.byteLength(ops, "utf8")} >> stream\n${ops}endstream\nendobj\n`,
      "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
    ];
    let pdf = "%PDF-1.4\n";
    const off = [0];
    for (const o of objs) { off.push(Buffer.byteLength(pdf, "utf8")); pdf += o; }
    const xref = Buffer.byteLength(pdf, "utf8");
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.slice(1).map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("");
    pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

    return new NextResponse(new Uint8Array(Buffer.from(pdf, "utf8")), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="intake-research-report.pdf"',
      },
    });
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Employee Performance");
  sheet.columns = [
    { header: "Code", key: "code", width: 14 },
    { header: "Name", key: "name", width: 24 },
    { header: "Status", key: "status", width: 12 },
    { header: "Assigned Leads", key: "assigned", width: 16 },
    { header: "Calls Logged", key: "calls", width: 14 },
    { header: "Conversions", key: "conversions", width: 14 },
  ];

  employees.forEach((e) =>
    sheet.addRow({
      code: e.employeeCode,
      name: e.name,
      status: e.status,
      assigned: e._count.assignedLeads,
      calls: e._count.callHistories,
      conversions: e._count.clients,
    })
  );
  sheet.getRow(1).font = { bold: true };

  const buf = Buffer.from(await workbook.xlsx.writeBuffer());
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="intake-research-report.xlsx"',
    },
  });
}

