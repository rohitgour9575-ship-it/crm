"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Search, Users, Briefcase, UserCheck, X, Loader2 } from "lucide-react";

interface SearchResult {
  leads: { id: string; leadCode: string; name: string; mobile: string; status: string }[];
  clients: { id: string; clientCode: string; name: string; mobile: string; status: string }[];
  employees: { id: string; employeeCode: string; name: string; role: string }[];
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult>({
    leads: [],
    clients: [],
    employees: [],
  });

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults({ leads: [], clients: [], employees: [] });
      return;
    }

    if (query.trim().length < 2) {
      setResults({ leads: [], clients: [], employees: [] });
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data);
        }
      } finally {
        setLoading(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [query, open]);

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#0A1A33]/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.18 }}
            className="vip-glass relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--border-strong)] shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search leads, clients, mobile numbers, employees..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              {loading && <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-gold)]" />}
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {query.trim().length < 2 ? (
                <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                  Type at least 2 characters to search across your authorized records.
                </div>
              ) : results.leads.length === 0 &&
                results.clients.length === 0 &&
                results.employees.length === 0 &&
                !loading ? (
                <div className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                  No matching records found.
                </div>
              ) : (
                <div className="space-y-3">
                  {results.leads.length > 0 && (
                    <div>
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Leads
                      </p>
                      {results.leads.map((lead) => (
                        <button
                          key={lead.id}
                          type="button"
                          onClick={() => navigate(`/leads?q=${encodeURIComponent(lead.leadCode)}`)}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-muted)]"
                        >
                          <span className="flex items-center gap-2.5">
                            <Briefcase className="h-4 w-4 text-[var(--brand-royal)]" />
                            <span className="font-medium">{lead.name}</span>
                            <span className="text-xs text-[var(--text-muted)] tabular-nums">
                              {lead.leadCode}
                            </span>
                          </span>
                          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                            {lead.mobile}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {results.clients.length > 0 && (
                    <div>
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Clients
                      </p>
                      {results.clients.map((client) => (
                        <button
                          key={client.id}
                          type="button"
                          onClick={() => navigate(`/clients?q=${encodeURIComponent(client.clientCode)}`)}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-muted)]"
                        >
                          <span className="flex items-center gap-2.5">
                            <UserCheck className="h-4 w-4 text-[var(--brand-emerald)]" />
                            <span className="font-medium">{client.name}</span>
                            <span className="text-xs text-[var(--text-muted)] tabular-nums">
                              {client.clientCode}
                            </span>
                          </span>
                          <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                            {client.mobile}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {results.employees.length > 0 && (
                    <div>
                      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Employees
                      </p>
                      {results.employees.map((emp) => (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => navigate(`/employees?q=${encodeURIComponent(emp.employeeCode)}`)}
                          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-muted)]"
                        >
                          <span className="flex items-center gap-2.5">
                            <Users className="h-4 w-4 text-[var(--brand-gold)]" />
                            <span className="font-medium">{emp.name}</span>
                            <span className="text-xs text-[var(--text-muted)] tabular-nums">
                              {emp.employeeCode}
                            </span>
                          </span>
                          <span className="text-xs text-[var(--text-secondary)]">{emp.role}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

