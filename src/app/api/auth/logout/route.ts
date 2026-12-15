import { NextResponse } from "next/server";
import { destroySession, getClientIp, getCurrentUser } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit/audit";

export async function POST() {
  const user = await getCurrentUser();
  const ipAddress = await getClientIp();

  await destroySession();

  if (user) {
    await recordAuditLog({
      actorId: user.id,
      action: "LOGOUT",
      entityType: "User",
      entityId: user.id,
      ipAddress,
    });
  }

  return NextResponse.json({ success: true });
}

