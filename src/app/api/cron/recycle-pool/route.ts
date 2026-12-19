import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

// Runs daily at 2:00 AM IST (20:30 UTC) via Vercel Cron
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const moved = await prisma.lead.updateMany({
    where: {
      assignedToId: { not: null },
      status: {
        notIn: [
          "NEW",
          "INTERESTED",
          "CALL_BACK",
          "FREE_CALL",
          "FOLLOW_UP_PENDING",
          "CONVERTED",
        ],
      },
    },
    data: { assignedToId: null },
  });

  return NextResponse.json({
    success: true,
    movedToAdminPool: moved.count,
  });
}
