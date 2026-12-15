import { requirePageAuth } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageAuth();

  return <AppShell user={user}>{children}</AppShell>;
}

