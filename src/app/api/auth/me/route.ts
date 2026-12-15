import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/auth/session";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;
  return NextResponse.json({ user });
}

