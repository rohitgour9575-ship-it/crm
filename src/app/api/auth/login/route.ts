import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { loginSchema } from "@/lib/validators/auth";
import { verifyPassword } from "@/lib/auth/password";
import { createSession, getClientIp } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials format" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const ipAddress = await getClientIp();
    const rate = checkRateLimit(`login:${ipAddress ?? "local"}:${email}`, 15, 300_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Retry in ${rate.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !(await verifyPassword(user.passwordHash, password))) {
      await recordAuditLog({
        actorId: user?.id ?? null,
        action: "LOGIN_FAILED",
        entityType: "User",
        entityId: user?.id ?? null,
        newValues: { email },
        ipAddress,
      });
      return NextResponse.json(
        { error: "Invalid email or password" },
        { status: 401 }
      );
    }

    if (user.status !== "ACTIVE") {
      await recordAuditLog({
        actorId: user.id,
        action: "LOGIN_BLOCKED_INACTIVE",
        entityType: "User",
        entityId: user.id,
        ipAddress,
      });
      return NextResponse.json(
        { error: "Your account is inactive or suspended. Contact Admin." },
        { status: 403 }
      );
    }

    await createSession(user.id);
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await recordAuditLog({
      actorId: user.id,
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: user.id,
      ipAddress,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        employeeCode: user.employeeCode,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("[LOGIN_ERROR]", error);
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again." },
      { status: 500 }
    );
  }
}

