import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/session";
import { buildErrorReportWorkbook, type ErrorReportRow } from "@/lib/excel/leads";

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const errors = Array.isArray(body?.errorRows) ? (body.errorRows as ErrorReportRow[]) : [];

  const buffer = await buildErrorReportWorkbook(errors);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="lead-upload-errors.xlsx"',
    },
  });
}

