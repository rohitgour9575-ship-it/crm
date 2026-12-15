import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "COMPLIANCE"]);
  if (errorResponse) return errorResponse;

  if (process.env.PROVIDER_MODE === "live") {
    return NextResponse.json(
      { error: "Mock signing is disabled in live mode" },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const now = new Date();

  const updated = await prisma.agreement.update({
    where: { id },
    data: {
      status: "SIGNED",
      signedAt: now,
      signedPdfKey: `mock-signed/${id}.pdf`,
      verificationMeta: {
        provider: "MOCK_ESIGN",
        verifiedAt: now.toISOString(),
      },
    },
  });

  await recordAuditLog({
    actorId: user.id,
    action: "MOCK_SIGN_AGREEMENT",
    entityType: "Agreement",
    entityId: id,
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ agreement: updated });
}

