"use client";

import { useState } from "react";
import { Plus, Search, UserCheck, UserX, Loader2, X } from "lucide-react";
import { Pagination } from "@/components/shared/pagination";

export interface EmployeeRow {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  mobile: string;
  role: "ADMIN" | "CALLING_EMPLOYEE" | "COMPLIANCE";
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  dailyLeadLimit: number | null;
  canDownloadReports: boolean;
  canExportLeads: boolean;
  _count: { assignedLeads: number };
}

export function EmployeesClient({ initialEmployees }: { initialEmployees: EmployeeRow[] }) {
  const [employees, setEmployees] = useState<EmployeeRow[]>(initialEmployees);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    role: "CALLING_EMPLOYEE" as "ADMIN" | "CALLING_EMPLOYEE" | "COMPLIANCE",
    dailyLeadLimit: "100",
    canDownloadReports: false,
    canExportLeads: false,
  });

  const filtered = employees.filter((e) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      e.email.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      e.mobile.includes(q)
    );
  });

  async function refresh() {
    const res = await fetch("/api/employees");
    if (res.ok) {
      const data = await res.json();
      setEmployees(data.employees ?? []);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          dailyLeadLimit: form.dailyLeadLimit ? Number(form.dailyLeadLimit) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to create employee");
        setSaving(false);
        return;
      }
      setModalOpen(false);
      setForm({
        name: "",
        email: "",
        mobile: "",
        password: "",
        role: "CALLING_EMPLOYEE",
        dailyLeadLimit: "100",
        canDownloadReports: false,
        canExportLeads: false,
      });
      await refresh();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(emp: EmployeeRow) {
    const nextStatus = emp.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    const res = await fetch(`/api/employees/${emp.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Employees &amp; Access</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage calling team, compliance officers, daily lead limits, and account status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#C9A45C] px-4 py-2.5 text-sm font-semibold text-[#0A1A33] hover:bg-[#d6b36d] transition cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name, code, email, mobile..."
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] py-2 pl-10 pr-4 text-sm focus:border-[#C9A45C] focus:outline-none"
        />
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Employee</th>
              <th className="px-5 py-3 font-medium">Role</th>
              <th className="px-5 py-3 font-medium">Mobile</th>
              <th className="px-5 py-3 font-medium">Assigned Leads</th>
              <th className="px-5 py-3 font-medium">Daily Limit</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((emp) => (
              <tr key={emp.id} className="hover:bg-[var(--bg-muted)]/30">
                <td className="px-5 py-3.5">
                  <p className="font-medium">{emp.name}</p>
                  <p className="text-xs text-[var(--text-muted)] tabular-nums">
                    {emp.employeeCode} · {emp.email}
                  </p>
                </td>
                <td className="px-5 py-3.5 text-xs font-medium">{emp.role.replace("_", " ")}</td>
                <td className="px-5 py-3.5 tabular-nums">{emp.mobile}</td>
                <td className="px-5 py-3.5 tabular-nums font-medium">{emp._count.assignedLeads}</td>
                <td className="px-5 py-3.5 tabular-nums">{emp.dailyLeadLimit ?? "Unlimited"}</td>
                <td className="px-5 py-3.5">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      emp.status === "ACTIVE"
                        ? "bg-[#0F8A6A]/15 text-[#0F8A6A]"
                        : "bg-[#B3364A]/15 text-[#B3364A]"
                    }`}
                  >
                    {emp.status}
                  </span>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => toggleStatus(emp)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
                  >
                    {emp.status === "ACTIVE" ? (
                      <>
                        <UserX className="h-3.5 w-3.5 text-[#B3364A]" /> Deactivate
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5 text-[#0F8A6A]" /> Activate
                      </>
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={Math.max(1, Math.ceil(filtered.length / pageSize))}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>

      {/* Mobile Cards */}
      <div className="grid gap-3 md:hidden">
        {filtered.map((emp) => (
          <div
            key={emp.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-semibold">{emp.name}</p>
                <p className="text-xs text-[var(--text-muted)] tabular-nums">{emp.employeeCode}</p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  emp.status === "ACTIVE"
                    ? "bg-[#0F8A6A]/15 text-[#0F8A6A]"
                    : "bg-[#B3364A]/15 text-[#B3364A]"
                }`}
              >
                {emp.status}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              {emp.role.replace("_", " ")} · {emp.mobile}
            </p>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-[var(--text-muted)] tabular-nums">
                Leads: {emp._count.assignedLeads}
              </span>
              <button
                type="button"
                onClick={() => toggleStatus(emp)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1 text-xs font-medium"
              >
                {emp.status === "ACTIVE" ? "Deactivate" : "Activate"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Create Employee Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-md rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">New Employee</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3.5">
              {error && (
                <div className="rounded-lg bg-[#B3364A]/15 px-3 py-2 text-xs text-[#B3364A]">
                  {error}
                </div>
              )}
              <input
                required
                placeholder="Full Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Work Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <input
                required
                placeholder="10-digit Mobile"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <input
                required
                type="password"
                placeholder="Initial Password (min 8 chars)"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm({ ...form, role: e.target.value as typeof form.role })
                  }
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                >
                  <option value="CALLING_EMPLOYEE">Calling Employee</option>
                  <option value="COMPLIANCE">Compliance</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <input
                  type="number"
                  placeholder="Daily Lead Limit"
                  value={form.dailyLeadLimit}
                  onChange={(e) => setForm({ ...form, dailyLeadLimit: e.target.value })}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Account
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

