import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { sendEmail } from "@/lib/providers/email";
import { sendWhatsAppTemplate } from "@/lib/providers/whatsapp";

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const clientId = typeof body?.clientId === "string" ? body.clientId : "";
  const channel = body?.channel as "EMAIL" | "WHATSAPP" | undefined;
  const templateName = typeof body?.templateName === "string" ? body.templateName : "WELCOME";

  const client = await prisma.client.findUnique({ where: { id: clientId } });
  if (!client) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  if (channel === "WHATSAPP") {
    const res = await sendWhatsAppTemplate({
      toMobile: client.mobile,
      templateName,
      variables: [client.name, client.clientCode],
    });
    const log = await prisma.communicationLog.create({
      data: {
        clientId: client.id,
        channel: "WHATSAPP",
        templateName,
        payload: { mode: res.mode },
        status: res.status,
        providerMsgId: res.providerMsgId,
      },
    });
    return NextResponse.json({ log, mode: res.mode });
  }

  if (!client.email) {
    return NextResponse.json({ error: "Client has no email address" }, { status: 400 });
  }

  const res = await sendEmail({
    to: client.email,
    subject: "Welcome to Intake Research",
    html: `<p>Dear ${client.name}, welcome to Intake Research (${client.clientCode}).</p>`,
  });
  const log = await prisma.communicationLog.create({
    data: {
      clientId: client.id,
      channel: "EMAIL",
      templateName,
      payload: { mode: res.mode },
      status: res.status,
      providerMsgId: res.providerMsgId,
    },
  });

  return NextResponse.json({ log, mode: res.mode });
}

