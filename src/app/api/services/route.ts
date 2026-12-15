import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const services = await prisma.service.findMany({
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ services });
}

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : null;
  const durationDays = Number(body?.durationDays);
  const price = Number(body?.price);
  const gstApplicable = body?.gstApplicable !== false;
  const gstRate = gstApplicable ? Number(body?.gstRate ?? 18) : 0;
  const termsAndConds =
    typeof body?.termsAndConds === "string" ? body.termsAndConds.trim() : null;

  if (!name || !Number.isFinite(durationDays) || durationDays <= 0 || !Number.isFinite(price) || price <= 0) {
    return NextResponse.json(
      { error: "Valid service name, durationDays, and price are required" },
      { status: 400 }
    );
  }

  const service = await prisma.service.create({
    data: {
      name,
      description,
      durationDays,
      price,
      gstApplicable,
      gstRate,
      termsAndConds,
    },
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "CREATE_SERVICE",
    entityType: "Service",
    entityId: service.id,
    newValues: { name, price, durationDays },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ service }, { status: 201 });
}

