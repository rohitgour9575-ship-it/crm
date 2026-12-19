import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireApiAuth, getClientIp } from "@/lib/auth/session";
import { createLeadSchema, normalizeIndianMobile } from "@/lib/validators/lead";
import { encryptPan, hashPan, maskPan } from "@/lib/crypto/pan";
import { recordAuditLog } from "@/lib/audit/audit";

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const status = searchParams.get("status") ?? "";
  const page = Math.max(1, Number(searchParams.get("page") ?? 1));
  const limit = Math.min(50, Math.max(10, Number(searchParams.get("limit") ?? 25)));

  const where = {
    ...(status ? { status: status as never } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { mobile: { contains: q } },
            { leadCode: { contains: q, mode: "insensitive" as const } },
            { city: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [leads, total, imports] = await Promise.all([
    prisma.lead.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        leadCode: true,
        name: true,
        mobile: true,
        email: true,
        city: true,
        state: true,
        panMasked: true,
        status: true,
        attemptCount: true,
        lastCallAt: true,
        callbackAt: true,
        createdAt: true,
        assignedTo: {
          select: { id: true, name: true, employeeCode: true },
        },
      },
    }),
    prisma.lead.count({ where }),
    prisma.leadImport.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        uploadedBy: { select: { name: true, employeeCode: true } },
      },
    }),
  ]);

  return NextResponse.json({
    leads,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    imports,
  });
}

export async function POST(request: Request) {
  const { user: admin, errorResponse } = await requireApiAuth(["ADMIN"]);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => null);
  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid lead data" },
      { status: 400 }
    );
  }

  const mobile = normalizeIndianMobile(parsed.data.mobile);
  if (!mobile) {
    return NextResponse.json(
      { error: "Invalid 10-digit Indian mobile number" },
      { status: 400 }
    );
  }

  const [existing, suppressed] = await Promise.all([
    prisma.lead.findUnique({ where: { mobile } }),
    prisma.suppressionList.findUnique({ where: { mobile } }),
  ]);

  if (suppressed) {
    return NextResponse.json(
      { error: `Number is on the suppression list (${suppressed.reason})` },
      { status: 409 }
    );
  }

  if (existing) {
    return NextResponse.json(
      { error: `Duplicate lead: ${existing.leadCode} (${existing.name}) already exists` },
      { status: 409 }
    );
  }

  const count = await prisma.lead.count();
  const leadCode = `LD-${String(count + 1).padStart(6, "0")}`;
  const pan = parsed.data.pan || null;

  const lead = await prisma.lead.create({
    data: {
      leadCode,
      name: parsed.data.name,
      mobile,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      city: parsed.data.city || null,
      state: parsed.data.state || null,
      pin: parsed.data.pin || null,
      panEncrypted: pan ? encryptPan(pan) : null,
      panHash: pan ? hashPan(pan) : null,
      panMasked: pan ? maskPan(pan) : null,
    },
  });

  await recordAuditLog({
    actorId: admin.id,
    action: "CREATE_LEAD",
    entityType: "Lead",
    entityId: lead.id,
    newValues: { leadCode: lead.leadCode },
    ipAddress: await getClientIp(),
  });

  return NextResponse.json({ lead }, { status: 201 });
}

