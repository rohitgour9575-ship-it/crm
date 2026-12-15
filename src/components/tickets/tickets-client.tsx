"use client";

import { useState } from "react";
import { Plus, X, Loader2 } from "lucide-react";
import { Pagination } from "@/components/shared/pagination";
import { formatISTDateTime } from "@/lib/utils/date";

interface TicketRow {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: string;
  resolutionRemarks: string | null;
  createdAt: string | Date;
  client: { clientCode: string; name: string };
}

interface ClientOption {
  id: string;
  clientCode: string;
  name: string;
}

export function TicketsClient({
  initialTickets,
  clients,
}: {
  initialTickets: TicketRow[];
  clients: ClientOption[];
}) {
  const [tickets, setTickets] = useState(initialTickets);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    clientId: clients[0]?.id ?? "",
    subject: "",
    description: "",
  });

  async function refresh() {
    const res = await fetch("/api/tickets");
    if (res.ok) {
      const data = await res.json();
      setTickets(data.tickets ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setModalOpen(false);
        setForm({ clientId: clients[0]?.id ?? "", subject: "", description: "" });
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    const res = await fetch(`/api/tickets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Support Tickets</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Client issue tracking, assignment, and resolution history.
          </p>
        </div>
        {clients.length > 0 && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C9A45C] px-4 py-2 text-sm font-semibold text-[#0A1A33] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Ticket
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Ticket #</th>
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Subject</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Created (IST)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {tickets.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                  No support tickets yet.
                </td>
              </tr>
            ) : (
              tickets.map((t) => (
                <tr key={t.id}>
                  <td className="px-5 py-3.5 font-medium tabular-nums">{t.ticketNumber}</td>
                  <td className="px-5 py-3.5 text-xs">
                    {t.client.name} ({t.client.clientCode})
                  </td>
                  <td className="px-5 py-3.5">{t.subject}</td>
                  <td className="px-5 py-3.5">
                    <select
                      value={t.status}
                      onChange={(e) => updateStatus(t.id, e.target.value)}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-xs"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN PROGRESS</option>
                      <option value="RESOLVED">RESOLVED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[var(--text-muted)] tabular-nums">
                    {formatISTDateTime(t.createdAt)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={Math.max(1, Math.ceil(tickets.length / pageSize))}
          totalItems={tickets.length}
          onPageChange={setPage}
        />
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-md rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Open Support Ticket</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <select
                value={form.clientId}
                onChange={(e) => setForm({ ...form, clientId: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.clientCode})
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Subject"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <textarea
                required
                rows={3}
                placeholder="Issue description..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Ticket
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

