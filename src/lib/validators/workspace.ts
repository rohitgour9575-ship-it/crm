import { z } from "zod";

export const CALL_STATUSES = [
  "INTERESTED",
  "CALL_BACK",
  "FREE_CALL",
  "NOT_INTERESTED",
  "NPC",
  "NO_RESPONSE",
  "NOT_REACHABLE",
  "SWITCHED_OFF",
  "BUSY",
  "INVALID_NUMBER",
  "CONVERTED",
  "FOLLOW_UP_PENDING",
] as const;

export const callLeadSchema = z
  .object({
    leadId: z.string().min(1),
    newStatus: z.enum(CALL_STATUSES),
    remarks: z.string().trim().max(1000).optional().or(z.literal("")),
    callbackAt: z.string().optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.newStatus === "CALL_BACK") {
        return Boolean(data.callbackAt && !Number.isNaN(Date.parse(data.callbackAt)));
      }
      return true;
    },
    {
      message: "Callback date and time are required for Call Back status",
      path: ["callbackAt"],
    }
  );

