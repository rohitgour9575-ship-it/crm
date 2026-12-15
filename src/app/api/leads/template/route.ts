import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/session";
import { buildSampleTemplateWorkbook } from "@/lib/excel/leads";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const buffer = await buildSampleTemplateWorkbook();
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="intake-research-leads-template.xlsx"',
    },
  });
}

