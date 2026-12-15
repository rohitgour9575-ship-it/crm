import { z } from "zod";

export const createEmployeeSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Valid 10-digit Indian mobile number required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["ADMIN", "CALLING_EMPLOYEE", "COMPLIANCE"]),
  dailyLeadLimit: z.number().int().positive().nullable().optional(),
  canDownloadReports: z.boolean().default(false),
  canExportLeads: z.boolean().default(false),
});

export const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).optional(),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Valid 10-digit Indian mobile number required")
    .optional(),
  role: z.enum(["ADMIN", "CALLING_EMPLOYEE", "COMPLIANCE"]).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).optional(),
  dailyLeadLimit: z.number().int().positive().nullable().optional(),
  canDownloadReports: z.boolean().optional(),
  canExportLeads: z.boolean().optional(),
});

