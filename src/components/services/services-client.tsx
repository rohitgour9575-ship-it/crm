"use client";

import { useState } from "react";
import { Plus, Power, X, Loader2 } from "lucide-react";

interface ServiceItem {
  id: string;
  name: string;
  description: string | null;
  durationDays: number;
  price: string | number;
  gstApplicable: boolean;
  gstRate: string | number;
  isActive: boolean;
}

export function ServicesClient({ initialServices }: { initialServices: ServiceItem[] }) {
  const [services, setServices] = useState(initialServices);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    durationDays: "90",
    price: "25000",
    gstApplicable: true,
    gstRate: "18",
  });

  async function refresh() {
    const res = await fetch("/api/services");
    if (res.ok) {
      const data = await res.json();
      setServices(data.services ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/services", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          durationDays: Number(form.durationDays),
          price: Number(form.price),
          gstApplicable: form.gstApplicable,
          gstRate: Number(form.gstRate),
        }),
      });
      if (res.ok) {
        setModalOpen(false);
        setForm({
          name: "",
          description: "",
          durationDays: "90",
          price: "25000",
          gstApplicable: true,
          gstRate: "18",
        });
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(srv: ServiceItem) {
    const res = await fetch(`/api/services/${srv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !srv.isActive }),
    });
    if (res.ok) await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Research Services</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Configure advisory plans, validity, pricing, and GST rules.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C9A45C] px-4 py-2 text-sm font-semibold text-[#0A1A33] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Service
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {services.map((srv) => (
          <div
            key={srv.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold">{srv.name}</h3>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">
                  {srv.durationDays} Days · GST {srv.gstApplicable ? `${Number(srv.gstRate)}%` : "Exempt"}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  srv.isActive
                    ? "bg-[#0F8A6A]/15 text-[#0F8A6A]"
                    : "bg-[#B3364A]/15 text-[#B3364A]"
                }`}
              >
                {srv.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            {srv.description && (
              <p className="text-xs text-[var(--text-secondary)]">{srv.description}</p>
            )}
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <p className="font-display text-xl font-semibold tabular-nums">
                ₹{Number(srv.price).toLocaleString("en-IN")}
              </p>
              <button
                type="button"
                onClick={() => toggleActive(srv)}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs cursor-pointer"
              >
                <Power className="h-3.5 w-3.5" />
                {srv.isActive ? "Deactivate" : "Activate"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-md rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Create Service</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                required
                placeholder="Service Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <textarea
                rows={2}
                placeholder="Description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Duration (Days)"
                  value={form.durationDays}
                  onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                />
                <input
                  type="number"
                  required
                  placeholder="Price (INR)"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Service
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

