import { requirePageAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { formatISTDateTime } from "@/lib/utils/date";

export default async function SettingsPage() {
  await requirePageAuth(["ADMIN"]);

  const auditLogs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: { actor: { select: { name: true, employeeCode: true } } },
  });

  const providerMode = process.env.PROVIDER_MODE === "live" ? "LIVE" : "MOCK";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          System Settings &amp; Audit Trail
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          External provider mode, security configuration, and immutable audit logs.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
            Provider Mode
          </p>
          <p className="font-display mt-2 text-2xl font-semibold text-[#C9A45C]">
            {providerMode}
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
            Display Timezone
          </p>
          <p className="font-display mt-2 text-2xl font-semibold">Asia/Kolkata</p>
        </div>
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
            PAN Encryption
          </p>
          <p className="font-display mt-2 text-2xl font-semibold text-[#0F8A6A]">
            AES-256-GCM
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Action</th>
              <th className="px-5 py-3 font-medium">Actor</th>
              <th className="px-5 py-3 font-medium">Entity</th>
              <th className="px-5 py-3 font-medium">Timestamp (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="px-5 py-3 font-medium">{log.action}</td>
                <td className="px-5 py-3 text-xs">
                  {log.actor ? `${log.actor.name} (${log.actor.employeeCode})` : "System"}
                </td>
                <td className="px-5 py-3 text-xs">{log.entityType}</td>
                <td className="px-5 py-3 text-xs text-[var(--text-muted)] tabular-nums">
                  {formatISTDateTime(log.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

