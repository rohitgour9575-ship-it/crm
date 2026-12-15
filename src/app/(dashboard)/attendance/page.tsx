import { requirePageAuth } from "@/lib/auth/session";
import { AttendanceClient } from "@/components/attendance/attendance-client";

export default async function AttendancePage() {
  const user = await requirePageAuth();
  return <AttendanceClient isAdmin={user.role === "ADMIN"} />;
}

