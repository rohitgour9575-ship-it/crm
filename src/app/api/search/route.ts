import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET(request: Request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (q.length < 2) {
    return NextResponse.json({ leads: [], clients: [], employees: [] });
  }

  const isEmployee = user.role === "CALLING_EMPLOYEE";
  const isAdmin = user.role === "ADMIN";
  const isCompliance = user.role === "COMPLIANCE";

  const [leads, clients, employees] = await Promise.all([
    isCompliance
      ? Promise.resolve([])
      : prisma.lead.findMany({
          where: {
            ...(isEmployee ? { assignedToId: user.id } : {}),
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { mobile: { contains: q } },
              { leadCode: { contains: q, mode: "insensitive" } },
            ],
          },
          select: {
            id: true,
            leadCode: true,
            name: true,
            mobile: true,
            status: true,
          },
          take: 5,
        }),
    prisma.client.findMany({
      where: {
        ...(isEmployee ? { assignedToId: user.id } : {}),
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { mobile: { contains: q } },
          { clientCode: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        clientCode: true,
        name: true,
        mobile: true,
        status: true,
      },
      take: 5,
    }),
    isAdmin
      ? prisma.user.findMany({
          where: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { employeeCode: { contains: q, mode: "insensitive" } },
            ],
          },
          select: {
            id: true,
            employeeCode: true,
            name: true,
            role: true,
          },
          take: 5,
        })
      : Promise.resolve([]),
  ]);

  return NextResponse.json({ leads, clients, employees });
}

