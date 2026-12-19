"use client";

import { useState } from "react";
import { Phone, Plus, Search, Upload, History, X, Loader2, Shuffle, RefreshCw } from "lucide-react";
import { UploadWizard } from "./upload-wizard";
import { Pagination } from "@/components/shared/pagination";
import { formatISTDateTime } from "@/lib/utils/date";

export interface LeadRow {
  id: string;
  leadCode: string;
  name: string;
  mobile: string;
  email: string | null;
  city: string | null;
  state: string | null;
  panMasked: string | null;
  status: string;
  attemptCount: number;
  createdAt: string | Date;
  assignedTo: { id: string; name: string; employeeCode: string } | null;
}

export interface ImportRow {
  id: string;
  fileName: string;
  totalRows: number;
  validCount: number;
  invalidCount: number;
  duplicateInFile: number;
  alreadyInDb: number;
  suppressedCount: number;
  createdAt: string | Date;
  uploadedBy: { name: string; employeeCode: string };
}

export function LeadsClient({
  initialLeads,
  initialImports,
}: {
  initialLeads: LeadRow[];
  initialImports: ImportRow[];
}) {
  const [leads, setLeads] = useState<LeadRow[]>(initialLeads);
  const [imports, setImports] = useState<ImportRow[]>(initialImports);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalLeads, setTotalLeads] = useState(initialLeads.length);
  const [tab, setTab] = useState<"pool" | "history">("pool");
  const [query, setQuery] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    mobile: "",
    email: "",
    city: "",
    state: "",
    pin: "",
    pan: "",
  });

  async function refresh(search = query, nextPage = page) {
    const res = await fetch(`/api/leads?q=${encodeURIComponent(search)}&page=${nextPage}&limit=25`);
    if (res.ok) {
      const data = await res.json();
      setLeads(data.leads ?? []);
      setImports(data.imports ?? []);
      setPage(data.page ?? nextPage);
      setTotalPages(data.totalPages ?? 1);
      setTotalLeads(data.total ?? 0);
    }
  }

  async function handleDistribute() {
    setActionMsg(null);
    const res = await fetch("/api/leads/distribute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error ?? "Distribution failed");
      return;
    }
    setActionMsg(`Distributed ${data.totalAssigned} leads equally across ${data.breakdown.length} employees.`);
    await refresh();
  }

  async function handleRecycle() {
    setActionMsg(null);
    const res = await fetch("/api/leads/recycle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ excludeMode: "all_previous_callers" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMsg(data.error ?? "Recycling failed");
      return;
    }
    setActionMsg(
      `Recycled ${data.recycledCount} leads (${data.noEligibleEmployeeCount} had no eligible employee).`
    );
    await refresh();
  }

  async function handleAddLead(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create lead");
        setSaving(false);
        return;
      }
      setAddOpen(false);
      setForm({ name: "", mobile: "", email: "", city: "", state: "", pin: "", pan: "" });
      await refresh();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Leads Pool</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Bulk Excel/CSV import, duplicate detection, and encrypted PAN storage.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDistribute}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <Shuffle className="h-4 w-4 text-[#2447A8]" />
            Distribute Equal
          </button>
          <button
            type="button"
            onClick={handleRecycle}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <RefreshCw className="h-4 w-4 text-[#0F8A6A]" />
            Recycle Pool
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Lead
          </button>
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C9A45C] px-4 py-2 text-sm font-semibold text-[#0A1A33] hover:bg-[#d6b36d] cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Bulk Upload
          </button>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-[#C9A45C]/40 bg-[var(--brand-gold-soft)] px-4 py-2.5 text-xs font-medium">
          {actionMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
        <button
          type="button"
          onClick={() => setTab("pool")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
            tab === "pool"
              ? "bg-[var(--brand-gold-soft)] text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          All Leads ({leads.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("history")}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium cursor-pointer ${
            tab === "history"
              ? "bg-[var(--brand-gold-soft)] text-[var(--text-primary)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Import History ({imports.length})
        </button>
      </div>

      {tab === "pool" ? (
        <>
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                refresh(e.target.value);
              }}
              placeholder="Search name, mobile, lead code, city..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-10 pr-4 text-sm focus:border-[#C9A45C] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3 font-medium">Lead</th>
                  <th className="px-5 py-3 font-medium">Mobile</th>
                  <th className="px-5 py-3 font-medium">Location</th>
                  <th className="px-5 py-3 font-medium">PAN (Masked)</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Assignee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {leads.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                      No leads found. Use Bulk Upload or Add Lead to get started.
                    </td>
                  </tr>
                ) : (
                  leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-[var(--bg-muted)]/30">
                      <td className="px-5 py-3.5">
                        <p className="font-medium">{lead.name}</p>
                        <p className="text-xs text-[var(--text-muted)] tabular-nums">
                          {lead.leadCode}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 tabular-nums">
                        <a
                          href={`tel:${lead.mobile}`}
                          className="inline-flex items-center gap-1.5 text-[#2447A8] hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {lead.mobile}
                        </a>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                        {[lead.city, lead.state].filter(Boolean).join(", ") || "—"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">{lead.panMasked ?? "—"}</td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-[var(--bg-muted)] px-2.5 py-0.5 text-xs font-medium">
                          {lead.status.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[var(--text-secondary)]">
                        {lead.assignedTo ? lead.assignedTo.name : "Unassigned"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={totalLeads}
              onPageChange={(p) => refresh(query, p)}
            />
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3 font-medium">File</th>
                <th className="px-5 py-3 font-medium">Uploaded By</th>
                <th className="px-5 py-3 font-medium">Valid</th>
                <th className="px-5 py-3 font-medium">Invalid</th>
                <th className="px-5 py-3 font-medium">Dupes / DB</th>
                <th className="px-5 py-3 font-medium">When (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {imports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                    No bulk imports yet.
                  </td>
                </tr>
              ) : (
                imports.map((imp) => (
                  <tr key={imp.id}>
                    <td className="px-5 py-3.5 font-medium">{imp.fileName}</td>
                    <td className="px-5 py-3.5 text-xs">{imp.uploadedBy.name}</td>
                    <td className="px-5 py-3.5 tabular-nums text-[#0F8A6A] font-semibold">
                      {imp.validCount}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-[#B3364A]">
                      {imp.invalidCount}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-xs">
                      {imp.duplicateInFile} / {imp.alreadyInDb}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[var(--text-muted)] tabular-nums">
                      {formatISTDateTime(imp.createdAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {wizardOpen && (
        <UploadWizard onClose={() => setWizardOpen(false)} onImported={() => refresh()} />
      )}

      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-md rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Add Single Lead</h2>
              <button type="button" onClick={() => setAddOpen(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddLead} className="space-y-3">
              {error && (
                <div className="rounded-lg bg-[#B3364A]/15 px-3 py-2 text-xs text-[#B3364A]">
                  {error}
                </div>
              )}
              <input
                required
                placeholder="Full Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="10-digit Mobile (+91 stripped) *"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <input
                type="email"
                placeholder="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  placeholder="City"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                />
                <input
                  placeholder="State"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                />
                <input
                  placeholder="Pincode"
                  value={form.pin}
                  onChange={(e) => setForm({ ...form, pin: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                />
              </div>
              <input
                placeholder="PAN (ABCDE1234F)"
                value={form.pan}
                onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm uppercase"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Lead
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

