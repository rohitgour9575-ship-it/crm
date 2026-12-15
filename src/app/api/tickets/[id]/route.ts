import { NextResponse } from "next/server";
import type { TicketStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { errorResponse } = await requireApiAuth(["ADMIN", "CALLING_EMPLOYEE"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);
  const status = body?.status as TicketStatus | undefined;
  const resolutionRemarks =
    typeof body?.resolutionRemarks === "string" ? body.resolutionRemarks.trim() : undefined;

  const updated = await prisma.supportTicket.update({
    where: { id },
    data: {
      ...(status ? { status } : {}),
      ...(resolutionRemarks !== undefined ? { resolutionRemarks } : {}),
      ...(status === "CLOSED" || status === "RESOLVED" ? { closedAt: new Date() } : {}),
    },
  });

  return NextResponse.json({ ticket: updated });
}

