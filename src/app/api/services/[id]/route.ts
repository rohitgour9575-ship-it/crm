import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json().catch(() => null);

  const service = await prisma.service.update({
    where: { id },
    data: {
      ...(typeof body?.isActive === "boolean" ? { isActive: body.isActive } : {}),
      ...(typeof body?.name === "string" ? { name: body.name.trim() } : {}),
      ...(typeof body?.price === "number" ? { price: body.price } : {}),
    },
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "UPDATE_SERVICE",
    entityType: "Service",
    entityId: id,
    newValues: body,
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ service });
}

