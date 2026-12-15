"use client";

import { useState } from "react";
import { FileText, Phone, Search, X, Loader2 } from "lucide-react";
import { Pagination } from "@/components/shared/pagination";

interface ClientRow {
  id: string;
  clientCode: string;
  name: string;
  mobile: string;
  email: string | null;
  city: string | null;
  state: string | null;
  panMasked: string | null;
  status: string;
  subscriptions: {
    id: string;
    status: string;
    service: { name: string; durationDays: number };
  }[];
}

interface ServiceOption {
  id: string;
  name: string;
  price: number;
  durationDays: number;
}

export function ClientsClient({
  initialClients,
  services,
  isAdmin,
}: {
  initialClients: ClientRow[];
  services: ServiceOption[];
  isAdmin: boolean;
}) {
  const [clients, setClients] = useState(initialClients);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [invoiceClient, setInvoiceClient] = useState<ClientRow | null>(null);
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function refresh(q = query) {
    const res = await fetch(`/api/clients?q=${encodeURIComponent(q)}`);
    if (res.ok) {
      const data = await res.json();
      setClients(data.clients ?? []);
    }
  }

  async function handleGenerateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!invoiceClient || !serviceId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: invoiceClient.id, serviceId }),
      });
      const data = await res.json();
      if (res.ok) {
        setMsg(`Invoice ${data.invoice.invoiceNumber} generated.`);
        setInvoiceClient(null);
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Clients</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Active research clients, subscriptions, and one-click invoicing.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl bg-[#0F8A6A]/15 px-4 py-2.5 text-xs font-medium text-[#0F8A6A]">
          {msg}
        </div>
      )}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            refresh(e.target.value);
          }}
          placeholder="Search client name, code, mobile..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-10 pr-4 text-sm"
        />
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Mobile</th>
              <th className="px-5 py-3 font-medium">PAN</th>
              <th className="px-5 py-3 font-medium">Latest Service</th>
              {isAdmin && <th className="px-5 py-3 font-medium text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {clients.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                  No clients yet. Convert a lead in Workspace to create a client.
                </td>
              </tr>
            ) : (
              clients.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--bg-muted)]/30">
                  <td className="px-5 py-3.5">
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">{c.clientCode}</p>
                  </td>
                  <td className="px-5 py-3.5 tabular-nums">
                    <a href={`tel:${c.mobile}`} className="inline-flex items-center gap-1 text-[#2447A8] hover:underline">
                      <Phone className="h-3.5 w-3.5" />
                      {c.mobile}
                    </a>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs">{c.panMasked ?? "—"}</td>
                  <td className="px-5 py-3.5 text-xs">
                    {c.subscriptions[0]
                      ? `${c.subscriptions[0].service.name} (${c.subscriptions[0].status})`
                      : "None"}
                  </td>
                  {isAdmin && (
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setInvoiceClient(c)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#C9A45C] px-3 py-1.5 text-xs font-semibold text-[#0A1A33] cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Invoice
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={Math.max(1, Math.ceil(clients.length / pageSize))}
          totalItems={clients.length}
          onPageChange={setPage}
        />
      </div>

      {invoiceClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-md rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">
                Generate Invoice · {invoiceClient.name}
              </h2>
              <button type="button" onClick={() => setInvoiceClient(null)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleGenerateInvoice} className="space-y-4">
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              >
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — ₹{s.price.toLocaleString("en-IN")} ({s.durationDays}d)
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Invoice
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

