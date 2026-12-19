import ExcelJS from "exceljs";
import { parse as parseCsv } from "csv-parse/sync";
import { normalizeIndianMobile, PAN_REGEX } from "@/lib/validators/lead";

export type LeadField =
  | "name"
  | "address"
  | "mobile"
  | "email"
  | "pan"
  | "state"
  | "city"
  | "pin";

export type ColumnMapping = Partial<Record<LeadField, string>>;

const HEADER_ALIASES: Record<LeadField, string[]> = {
  name: ["name", "full name", "client name", "lead name"],
  address: ["address", "full address", "street"],
  mobile: ["number", "mobile", "phone", "mobile number", "phone number", "contact"],
  email: ["gmail", "email", "email id", "e-mail"],
  pan: ["pancard", "pan", "pan card", "pan number"],
  state: ["state"],
  city: ["city", "town"],
  pin: ["pincode", "pin", "pin code", "postal code", "zip"],
};

export function autoMatchColumns(headers: string[]): ColumnMapping {
  const mapping: ColumnMapping = {};
  const lowerHeaders = headers.map((h) => ({ raw: h, norm: h.trim().toLowerCase() }));

  (Object.keys(HEADER_ALIASES) as LeadField[]).forEach((field) => {
    const aliases = HEADER_ALIASES[field];
    const match = lowerHeaders.find((h) => aliases.includes(h.norm));
    if (match) {
      mapping[field] = match.raw;
    }
  });

  return mapping;
}

function cellToString(cellVal: unknown): string {
  if (cellVal === null || cellVal === undefined) return "";
  if (typeof cellVal === "object") {
    const obj = cellVal as { text?: string; richText?: { text: string }[]; result?: unknown };
    if (typeof obj.text === "string") return obj.text.trim();
    if (Array.isArray(obj.richText)) return obj.richText.map((r) => r.text).join("").trim();
    if (obj.result !== undefined) return String(obj.result).trim();
  }
  return String(cellVal).trim();
}

export async function parseSpreadsheetBuffer(
  buffer: Buffer,
  fileName: string
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".csv")) {
    const records = parseCsv(buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, string>[];

    const headers = records.length > 0 ? Object.keys(records[0]) : [];
    return { headers, rows: records };
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return { headers: [], rows: [] };
  }

  const headers: string[] = [];
  const rows: Record<string, string>[] = [];

  sheet.eachRow((row, rowNumber) => {
    const values = row.values as (string | number | null | undefined)[];
    if (rowNumber === 1) {
      for (let i = 1; i < values.length; i++) {
        headers.push(String(values[i] ?? `Column_${i}`).trim());
      }
      return;
    }

    const record: Record<string, string> = {};
    let hasAnyValue = false;
    headers.forEach((header, idx) => {
      const cellVal = values[idx + 1];
      const str = cellToString(cellVal);
      if (str) hasAnyValue = true;
      record[header] = str;
    });
    if (hasAnyValue) {
      rows.push(record);
    }
  });

  return { headers, rows };
}

export async function buildSampleTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Leads Template");

  sheet.columns = [
    { header: "Name", key: "name", width: 24 },
    { header: "Address", key: "address", width: 32 },
    { header: "Number", key: "number", width: 16 },
    { header: "Gmail", key: "gmail", width: 26 },
    { header: "Pancard", key: "pancard", width: 16 },
    { header: "State", key: "state", width: 18 },
    { header: "City", key: "city", width: 18 },
    { header: "Pincode", key: "pin", width: 12 },
  ];

  sheet.addRow({
    name: "Rohan Sharma",
    address: "402 Nariman Point",
    number: "9820012345",
    gmail: "rohan.sharma@gmail.com",
    pancard: "ABCDE1234F",
    state: "Maharashtra",
    city: "Mumbai",
    pin: "400021",
  });

  sheet.getRow(1).font = { bold: true };
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export interface ErrorReportRow {
  rowNumber: number;
  name: string;
  mobile: string;
  reason: string;
}

export async function buildErrorReportWorkbook(
  errors: ErrorReportRow[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Rejected Rows");

  sheet.columns = [
    { header: "Row #", key: "rowNumber", width: 10 },
    { header: "Name", key: "name", width: 24 },
    { header: "Number", key: "mobile", width: 18 },
    { header: "Rejection Reason", key: "reason", width: 42 },
  ];

  errors.forEach((e) => sheet.addRow(e));
  sheet.getRow(1).font = { bold: true };
  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function validateEmailBasic(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export { normalizeIndianMobile, PAN_REGEX };

