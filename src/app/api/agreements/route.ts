import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { createESignRequest } from "@/lib/providers/esign";
import { sendEmail } from "@/lib/providers/email";
import { recordAuditLog } from "@/lib/audit/audit";

export async function GET() {
  const { errorResponse } = await requireApiAuth(["ADMIN", "COMPLIANCE"]);
  if (errorResponse) return errorResponse;

  const agreements = await prisma.agreement.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      client: { select: { id: true, clientCode: true, name: true, mobile: true, email: true } },
    },
  });

  return NextResponse.json({ agreements });
}

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const clientId = typeof body?.clientId === "string" ? body.clientId : "";
  const documentVersion =
    typeof body?.documentVersion === "string" ? body.documentVersion : "SEBI-RA-MITC-v1.0";

  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const draft = await prisma.agreement.create({
    data: {
      clientId: client.id,
      documentVersion,
      status: "DRAFT",
    },
  });

  const esign = await createESignRequest({
    agreementId: draft.id,
    clientName: client.name,
    clientEmail: client.email,
    clientMobile: client.mobile,
    documentVersion,
  });

  const updated = await prisma.agreement.update({
    where: { id: draft.id },
    data: {
      status: "PENDING_SIGNATURE",
      providerRef: esign.providerRef,
      signingUrl: esign.signingUrl,
      signingExpiresAt: esign.expiresAt,
    },
    include: {
      client: { select: { id: true, clientCode: true, name: true, mobile: true, email: true } },
    },
  });

  if (client.email) {
    const emailRes = await sendEmail({
      to: client.email,
      subject: `Intake Research Agreement (${documentVersion})`,
      html: `<p>Dear ${client.name}, please sign your agreement at: ${esign.signingUrl}</p>`,
    });
    await prisma.communicationLog.create({
      data: {
        clientId: client.id,
        channel: "EMAIL",
        templateName: "AGREEMENT_SIGN_LINK",
        payload: { signingUrl: esign.signingUrl, mode: emailRes.mode },
        status: emailRes.status,
        providerMsgId: emailRes.providerMsgId,
      },
    });
  }

  await recordAuditLog({
    actorId: admin.id,
    action: "SEND_AGREEMENT",
    entityType: "Agreement",
    entityId: updated.id,
    newValues: { documentVersion, mode: esign.mode },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ agreement: updated, mode: esign.mode }, { status: 201 });
}

