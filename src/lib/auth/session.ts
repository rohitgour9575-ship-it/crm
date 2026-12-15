import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

export const SESSION_COOKIE_NAME = "ir_crm_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface AuthenticatedUser {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  mobile: string;
  role: Role;
  canDownloadReports: boolean;
  canExportLeads: boolean;
}

function hashToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET ?? "dev-fallback-secret";
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

export async function getClientIp(): Promise<string | null> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? null;
  }
  return h.get("x-real-ip");
}

export async function createSession(userId: string): Promise<void> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  const h = await headers();
  const ipAddress = await getClientIp();
  const userAgent = h.get("user-agent");

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      ipAddress,
      userAgent,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } });
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = hashToken(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          employeeCode: true,
          name: true,
          email: true,
          mobile: true,
          role: true,
          status: true,
          canDownloadReports: true,
          canExportLeads: true,
        },
      },
    },
  });

  if (!session) return null;

  if (session.expiresAt < new Date() || session.user.status !== "ACTIVE") {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  return {
    id: session.user.id,
    employeeCode: session.user.employeeCode,
    name: session.user.name,
    email: session.user.email,
    mobile: session.user.mobile,
    role: session.user.role,
    canDownloadReports: session.user.canDownloadReports,
    canExportLeads: session.user.canExportLeads,
  };
}

export async function requirePageAuth(allowedRoles?: Role[]): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect("/");
  }
  return user;
}

export async function requireApiAuth(
  allowedRoles?: Role[]
): Promise<
  | { user: AuthenticatedUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      user: null,
      errorResponse: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { user, errorResponse: null };
}

