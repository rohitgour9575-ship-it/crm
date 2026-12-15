import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CALLING_EMPLOYEE"]);
  if (errorResponse) return errorResponse;

  const tickets = await prisma.supportTicket.findMany({
    where: user.role === "CALLING_EMPLOYEE" ? { assignedToId: user.id } : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      client: { select: { id: true, clientCode: true, name: true, mobile: true } },
      assignedTo: { select: { id: true, name: true, employeeCode: true } },
    },
  });

  return NextResponse.json({ tickets });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CALLING_EMPLOYEE"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const clientId = typeof body?.clientId === "string" ? body.clientId : "";
  const subject = typeof body?.subject === "string" ? body.subject.trim() : "";
  const description =
    typeof body?.description === "string" ? body.description.trim() : "";

  if (!clientId || subject.length < 3 || description.length < 3) {
    return NextResponse.json(
      { error: "Client, subject, and description are required" },
      { status: 400 }
    );
  }

  const count = await prisma.supportTicket.count();
  const ticketNumber = `TKT-${String(count + 1).padStart(5, "0")}`;

  const ticket = await prisma.supportTicket.create({
    data: {
      ticketNumber,
      clientId,
      assignedToId: user.id,
      subject,
      description,
      status: "OPEN",
    },
    include: {
      client: { select: { clientCode: true, name: true } },
    },
  });

  return NextResponse.json({ ticket }, { status: 201 });
}

