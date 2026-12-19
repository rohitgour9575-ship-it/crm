import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { encryptPan, hashPan, maskPan } from "@/lib/crypto/pan";
import { recordAuditLog } from "@/lib/audit/audit";
import type { ValidPreviewRow } from "../preview/route";

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const fileName = typeof body?.fileName === "string" ? body.fileName : "import.xlsx";
  const summary = body?.summary ?? {};
  const validRows = Array.isArray(body?.validRows) ? (body.validRows as ValidPreviewRow[]) : [];

  if (validRows.length === 0) {
    return NextResponse.json({ error: "No valid rows to import" }, { status: 400 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const importRecord = await tx.leadImport.create({
      data: {
        fileName,
        uploadedById: admin.id,
        totalRows: Number(summary.totalRows ?? validRows.length),
        validCount: validRows.length,
        invalidCount: Number(summary.invalidCount ?? 0),
        duplicateInFile: Number(summary.duplicateInFile ?? 0),
        alreadyInDb: Number(summary.alreadyInDb ?? 0),
        suppressedCount: Number(summary.suppressedCount ?? 0),
        status: "COMPLETED",
      },
    });

    const existingCount = await tx.lead.count();
    let seq = existingCount;

    const dataToInsert = validRows.map((row) => {
      seq += 1;
      const leadCode = `LD-${String(seq).padStart(6, "0")}`;
      return {
        leadCode,
        name: row.name.trim(),
        mobile: row.mobile,
        email: row.email || null,
        address: row.address || null,
        city: row.city || null,
        state: row.state || null,
        pin: row.pin || null,
        panEncrypted: row.pan ? encryptPan(row.pan) : null,
        panHash: row.pan ? hashPan(row.pan) : null,
        panMasked: row.pan ? maskPan(row.pan) : null,
        importId: importRecord.id,
      };
    });

    const inserted = await tx.lead.createMany({
      data: dataToInsert,
      skipDuplicates: true,
    });

    return { importRecord, insertedCount: inserted.count };
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "BULK_IMPORT_LEADS",
    entityType: "LeadImport",
    entityId: result.importRecord.id,
    newValues: {
      fileName,
      insertedCount: result.insertedCount,
    },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({
    importId: result.importRecord.id,
    insertedCount: result.insertedCount,
  });
}

