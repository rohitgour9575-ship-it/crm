"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Clock,
  Loader2,
  Phone,
  PhoneCall,
  X,
} from "lucide-react";
import { CALL_STATUSES } from "@/lib/validators/workspace";
import { formatISTDateTime } from "@/lib/utils/date";

export interface WorkspaceLead {
  id: string;
  leadCode: string;
  name: string;
  mobile: string;
  email: string | null;
  city: string | null;
  state: string | null;
  panMasked: string | null;
  status: string;
  remarks: string | null;
  callbackAt: string | Date | null;
  lastCallAt: string | Date | null;
  attemptCount: number;
  isOverdue?: boolean;
  callHistory: {
    id: string;
    previousStatus: string;
    newStatus: string;
    remarks: string | null;
    callbackAt: string | Date | null;
    calledAt: string | Date;
    employee: { name: string; employeeCode: string };
  }[];
}

export function WorkspaceClient({
  initialData,
}: {
  initialData: {
    newLeads: WorkspaceLead[];
    activeList: WorkspaceLead[];
    freeCalls: WorkspaceLead[];
    followUps: WorkspaceLead[];
    converted: WorkspaceLead[];
    statusCounts: Record<string, number>;
  };
}) {
  const [data, setData] = useState(initialData);
  const [tab, setTab] = useState<"new" | "active" | "free_call" | "followups" | "converted">("new");
  const [selectedLead, setSelectedLead] = useState<WorkspaceLead | null>(null);
  const [newStatus, setNewStatus] = useState<string>("INTERESTED");
  const [remarks, setRemarks] = useState("");
  const [callbackAt, setCallbackAt] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentList =
    tab === "new"
      ? data.newLeads
      : tab === "active"
      ? data.activeList
      : tab === "free_call"
      ? data.freeCalls
      : tab === "followups"
      ? data.followUps
      : data.converted;

  async function refresh() {
    const res = await fetch("/api/workspace");
    if (res.ok) {
      const json = await res.json();
      setData(json);
    }
  }

  function openCallDrawer(lead: WorkspaceLead) {
    setSelectedLead(lead);
    setNewStatus(lead.status === "NEW" ? "INTERESTED" : lead.status);
    setRemarks("");
    setCallbackAt("");
    setError(null);
  }

  async function handleLogCall(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLead) return;
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/workspace/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: selectedLead.id,
          newStatus,
          remarks,
          callbackAt: newStatus === "CALL_BACK" ? callbackAt : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to log call");
        setSaving(false);
        return;
      }
      setSelectedLead(null);
      await refresh();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  const tabs = [
    { id: "new" as const, label: "New Leads", count: data.newLeads.length },
    { id: "active" as const, label: "Active List", count: data.activeList.length },
    { id: "free_call" as const, label: "Free Call", count: data.freeCalls?.length ?? 0 },
    { id: "followups" as const, label: "Follow-ups", count: data.followUps.length },
    { id: "converted" as const, label: "Converted", count: data.converted.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Calling Workspace
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Interested, Call Back, Free Call, Follow-up &amp; Converted stay in your workspace. Other statuses return to Admin Pool.
        </p>
      </div>

      {/* Status Summary Strip */}
      <div className="flex flex-wrap gap-2">
        {CALL_STATUSES.map((st) => (
          <div
            key={st}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs"
          >
            <span className="text-[var(--text-muted)]">{st.replace(/_/g, " ")}: </span>
            <span className="font-semibold tabular-nums">
              {data.statusCounts?.[st] ?? 0}
            </span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
              tab === t.id
                ? "bg-[var(--brand-gold-soft)] text-[var(--text-primary)] border border-[#C9A45C]/40"
                : "text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
            }`}
          >
            <span>{t.label}</span>
            <span className="rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-xs tabular-nums">
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Lead Cards / Rows */}
      <div className="space-y-3">
        <AnimatePresence mode="popLayout">
          {currentList.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-muted)]"
            >
              No leads in this queue.
            </motion.div>
          ) : (
            currentList.map((lead) => (
              <motion.div
                key={lead.id}
                layout
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 hover:border-[#C9A45C]/50 transition"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{lead.name}</span>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {lead.leadCode}
                    </span>
                    <span className="rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-medium">
                      {lead.status.replace(/_/g, " ")}
                    </span>
                    {lead.isOverdue && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#B3364A]/15 px-2 py-0.5 text-[11px] font-semibold text-[#B3364A]">
                        <AlertCircle className="h-3 w-3" /> Overdue
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                    <a
                      href={`tel:${lead.mobile}`}
                      className="inline-flex items-center gap-1 text-[#2447A8] hover:underline tabular-nums"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      {lead.mobile}
                    </a>
                    <span>{[lead.city, lead.state].filter(Boolean).join(", ") || "—"}</span>
                    <span className="tabular-nums">Attempts: {lead.attemptCount}</span>
                    {lead.callbackAt && (
                      <span className="inline-flex items-center gap-1 tabular-nums text-[#C9A45C]">
                        <Clock className="h-3 w-3" />
                        {formatISTDateTime(lead.callbackAt)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openCallDrawer(lead)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C9A45C] px-4 py-2 text-xs font-semibold text-[#0A1A33] hover:bg-[#d6b36d] cursor-pointer shrink-0"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Log Call
                </button>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Call & Update Status Modal */}
      {selectedLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-lg rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold">{selectedLead.name}</h2>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {selectedLead.leadCode} · {selectedLead.mobile}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`tel:${selectedLead.mobile}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F8A6A] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Free Call
                </a>
                <button type="button" onClick={() => setSelectedLead(null)} className="p-1">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleLogCall} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-[#B3364A]/15 px-3 py-2 text-xs text-[#B3364A]">
                  {error}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Call Outcome Status *
                </label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                >
                  {CALL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              {newStatus === "CALL_BACK" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    Callback Date &amp; Time (Required) *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={callbackAt}
                    onChange={(e) => setCallbackAt(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  Call Remarks
                </label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter call summary..."
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Call &amp; Update Status
              </button>
            </form>

            {selectedLead.callHistory.length > 0 && (
              <div className="mt-6 border-t border-[var(--border-subtle)] pt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Immutable Call History
                </p>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {selectedLead.callHistory.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between font-medium">
                        <span>
                          {h.previousStatus} → {h.newStatus}
                        </span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {formatISTDateTime(h.calledAt)}
                        </span>
                      </div>
                      {h.remarks && (
                        <p className="mt-1 text-[var(--text-secondary)]">{h.remarks}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

