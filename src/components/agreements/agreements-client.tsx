"use client";

import { useState } from "react";
import { CheckCircle2, FileSignature, Send, Loader2 } from "lucide-react";
import { Pagination } from "@/components/shared/pagination";
import { formatISTDateTime } from "@/lib/utils/date";

interface AgreementRow {
  id: string;
  documentVersion: string;
  status: string;
  signedAt: string | Date | null;
  createdAt: string | Date;
  client: { id: string; clientCode: string; name: string; mobile: string };
}

interface ClientOption {
  id: string;
  clientCode: string;
  name: string;
}

export function AgreementsClient({
  initialAgreements,
  clients,
  isAdmin,
}: {
  initialAgreements: AgreementRow[];
  clients: ClientOption[];
  isAdmin: boolean;
}) {
  const [agreements, setAgreements] = useState(initialAgreements);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [sending, setSending] = useState(false);

  async function refresh() {
    const res = await fetch("/api/agreements");
    if (res.ok) {
      const data = await res.json();
      setAgreements(data.agreements ?? []);
    }
  }

  async function handleSend() {
    if (!clientId) return;
    setSending(true);
    try {
      const res = await fetch("/api/agreements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId }),
      });
      if (res.ok) await refresh();
    } finally {
      setSending(false);
    }
  }

  async function handleMockSign(id: string) {
    const res = await fetch(`/api/agreements/${id}/mock-sign`, { method: "POST" });
    if (res.ok) await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            Agreements &amp; Compliance Vault
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            T&amp;C + MITC e-signature tracking. Signed PDFs restricted to Admin &amp; Compliance.
          </p>
        </div>

        {isAdmin && clients.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.clientCode})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={sending}
              onClick={handleSend}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C9A45C] px-4 py-2 text-sm font-semibold text-[#0A1A33] cursor-pointer"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send E-Sign
            </button>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Version</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Signed At (IST)</th>
              <th className="px-5 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {agreements.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                  No agreements dispatched yet.
                </td>
              </tr>
            ) : (
              agreements.map((ag) => (
                <tr key={ag.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium">{ag.client.name}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {ag.client.clientCode}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-xs font-mono">{ag.documentVersion}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        ag.status === "SIGNED"
                          ? "bg-[#0F8A6A]/15 text-[#0F8A6A]"
                          : "bg-[#C9A45C]/20 text-[#C9A45C]"
                      }`}
                    >
                      <FileSignature className="h-3 w-3" />
                      {ag.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-xs tabular-nums">
                    {formatISTDateTime(ag.signedAt)}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    {ag.status !== "SIGNED" && (
                      <button
                        type="button"
                        onClick={() => handleMockSign(ag.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs hover:bg-[var(--bg-muted)] cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8A6A]" />
                        Simulate Sign (Mock)
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={Math.max(1, Math.ceil(agreements.length / pageSize))}
          totalItems={agreements.length}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

