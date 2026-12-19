import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import {
  autoMatchColumns,
  parseSpreadsheetBuffer,
  validateEmailBasic,
  type ColumnMapping,
  type ErrorReportRow,
} from "@/lib/excel/leads";
import { normalizeIndianMobile, PAN_REGEX } from "@/lib/validators/lead";

export interface ValidPreviewRow {
  name: string;
  mobile: string;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pin: string | null;
  pan: string | null;
}

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  const mappingRaw = formData?.get("mapping");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please upload an .xlsx or .csv file" }, { status: 400 });
  }

  const fileName = file.name;
  if (!fileName.toLowerCase().endsWith(".xlsx") && !fileName.toLowerCase().endsWith(".csv")) {
    return NextResponse.json(
      { error: "Only .xlsx and .csv files are supported" },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { headers, rows } = await parseSpreadsheetBuffer(buffer, fileName);

  if (headers.length === 0 || rows.length === 0) {
    return NextResponse.json(
      { error: "The uploaded file is empty or missing headers" },
      { status: 400 }
    );
  }

  let mapping: ColumnMapping = autoMatchColumns(headers);
  if (typeof mappingRaw === "string" && mappingRaw.trim()) {
    try {
      mapping = JSON.parse(mappingRaw) as ColumnMapping;
    } catch {
      return NextResponse.json({ error: "Invalid column mapping JSON" }, { status: 400 });
    }
  }

  const seenInFile = new Set<string>();
  const candidateMobiles: string[] = [];
  const prelim: {
    rowNumber: number;
    name: string;
    rawMobile: string;
    mobile: string | null;
    email: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pin?: string | null;
    pan: string | null;
    errorReason: string | null;
  }[] = [];

  let invalidCount = 0;
  let duplicateInFile = 0;

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    const name = (mapping.name ? row[mapping.name] : "")?.trim() ?? "";
    const rawMobile = (mapping.mobile ? row[mapping.mobile] : "")?.trim() ?? "";
    const email = (mapping.email ? row[mapping.email] : "")?.trim() || null;
    const address = (mapping.address ? row[mapping.address] : "")?.trim() || null;
    const city = (mapping.city ? row[mapping.city] : "")?.trim() || null;
    const state = (mapping.state ? row[mapping.state] : "")?.trim() || null;
    const pin = (mapping.pin ? row[mapping.pin] : "")?.trim() || null;
    const rawPan = (mapping.pan ? row[mapping.pan] : "")?.trim().toUpperCase() || null;

    if (!name) {
      invalidCount++;
      prelim.push({
        rowNumber,
        name: "(Missing)",
        rawMobile,
        mobile: null,
        email,
        address,
        city,
        state,
        pan: rawPan,
        errorReason: "Name is required",
      });
      return;
    }

    const mobile = normalizeIndianMobile(rawMobile);
    if (!mobile) {
      invalidCount++;
      prelim.push({
        rowNumber,
        name,
        rawMobile,
        mobile: null,
        email,
        address,
        city,
        state,
        pan: rawPan,
        errorReason: "Invalid 10-digit Indian mobile number",
      });
      return;
    }

    if (email && !validateEmailBasic(email)) {
      invalidCount++;
      prelim.push({
        rowNumber,
        name,
        rawMobile,
        mobile,
        email,
        address,
        city,
        state,
        pan: rawPan,
        errorReason: "Invalid email format",
      });
      return;
    }

    if (rawPan && !PAN_REGEX.test(rawPan)) {
      invalidCount++;
      prelim.push({
        rowNumber,
        name,
        rawMobile,
        mobile,
        email,
        address,
        city,
        state,
        pan: rawPan,
        errorReason: "Invalid PAN format (expected ABCDE1234F)",
      });
      return;
    }

    if (seenInFile.has(mobile)) {
      duplicateInFile++;
      prelim.push({
        rowNumber,
        name,
        rawMobile,
        mobile,
        email,
        address,
        city,
        state,
        pan: rawPan,
        errorReason: "Duplicate mobile number within this file",
      });
      return;
    }

    seenInFile.add(mobile);
    candidateMobiles.push(mobile);
    prelim.push({
      rowNumber,
      name,
      rawMobile,
      mobile,
      email,
      address,
      city,
      state,
      pin,
      pan: rawPan,
      errorReason: null,
    });
  });

  const [existingLeads, suppressedRecords] = await Promise.all([
    candidateMobiles.length > 0
      ? prisma.lead.findMany({
          where: { mobile: { in: candidateMobiles } },
          select: { mobile: true },
        })
      : Promise.resolve([]),
    candidateMobiles.length > 0
      ? prisma.suppressionList.findMany({
          where: { mobile: { in: candidateMobiles } },
          select: { mobile: true, reason: true },
        })
      : Promise.resolve([]),
  ]);

  const existingSet = new Set(existingLeads.map((l) => l.mobile));
  const suppressedMap = new Map(
    suppressedRecords.filter((s) => s.mobile).map((s) => [s.mobile!, s.reason])
  );

  let alreadyInDb = 0;
  let suppressedCount = 0;
  const validRows: ValidPreviewRow[] = [];
  const errorRows: ErrorReportRow[] = [];

  for (const item of prelim) {
    if (item.errorReason) {
      errorRows.push({
        rowNumber: item.rowNumber,
        name: item.name,
        mobile: item.rawMobile,
        reason: item.errorReason,
      });
      continue;
    }

    if (item.mobile && suppressedMap.has(item.mobile)) {
      suppressedCount++;
      errorRows.push({
        rowNumber: item.rowNumber,
        name: item.name,
        mobile: item.mobile,
        reason: `Suppressed (${suppressedMap.get(item.mobile)})`,
      });
      continue;
    }

    if (item.mobile && existingSet.has(item.mobile)) {
      alreadyInDb++;
      errorRows.push({
        rowNumber: item.rowNumber,
        name: item.name,
        mobile: item.mobile,
        reason: "Already exists in database (never overwritten)",
      });
      continue;
    }

    if (item.mobile) {
      validRows.push({
        name: item.name,
        mobile: item.mobile,
        email: item.email,
        address: item.address,
        city: item.city,
        state: item.state,
        pin: item.pin ?? null,
        pan: item.pan,
      });
    }
  }

  return NextResponse.json({
    fileName,
    headers,
    mapping,
    summary: {
      totalRows: rows.length,
      validCount: validRows.length,
      invalidCount,
      duplicateInFile,
      alreadyInDb,
      suppressedCount,
    },
    validRows,
    errorRows,
  });
}

