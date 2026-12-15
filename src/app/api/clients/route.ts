import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";
import { normalizeIndianMobile } from "@/lib/validators/lead";

export async function GET(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  const clients = await prisma.client.findMany({
    where: {
      ...(user.role === "CALLING_EMPLOYEE" ? { assignedToId: user.id } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { mobile: { contains: q } },
              { clientCode: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      clientCode: true,
      name: true,
      mobile: true,
      email: true,
      city: true,
      state: true,
      panMasked: true,
      status: true,
      createdAt: true,
      assignedTo: { select: { id: true, name: true, employeeCode: true } },
      subscriptions: {
        orderBy: { createdAt: "desc" },
        take: 3,
        include: { service: { select: { name: true, durationDays: true } } },
      },
    },
  });

  return NextResponse.json({ clients });
}

export async function POST(request: Request) {
  const { user, errorResponse } = await requireApiAuth(["ADMIN", "CALLING_EMPLOYEE"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const mobile = normalizeIndianMobile(body?.mobile);
  const email = typeof body?.email === "string" ? body.email.trim() || null : null;
  const city = typeof body?.city === "string" ? body.city.trim() || null : null;
  const state = typeof body?.state === "string" ? body.state.trim() || null : null;

  if (!name || !mobile) {
    return NextResponse.json(
      { error: "Valid name and 10-digit Indian mobile are required" },
      { status: 400 }
    );
  }

  const existing = await prisma.client.findUnique({ where: { mobile } });
  if (existing) {
    return NextResponse.json(
      { error: `Client ${existing.clientCode} already exists` },
      { status: 409 }
    );
  }

  const count = await prisma.client.count();
  const clientCode = `CL-${String(count + 1).padStart(6, "0")}`;

  const client = await prisma.client.create({
    data: {
      clientCode,
      name,
      mobile,
      email,
      city,
      state,
      assignedToId: user.id,
    },
  });

  return NextResponse.json({ client }, { status: 201 });
}

