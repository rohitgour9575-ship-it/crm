"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Briefcase,
  CalendarCheck,
  FileSignature,
  Layers,
  PhoneCall,
  ShieldCheck,
  UserCheck,
  Users,
  ArrowUpRight,
} from "lucide-react";

const ICON_MAP = {
  Briefcase,
  UserCheck,
  Users,
  Layers,
  FileSignature,
  ShieldCheck,
  PhoneCall,
  CalendarCheck,
};

export interface OverviewCard {
  label: string;
  value: number | string;
  icon: keyof typeof ICON_MAP;
  href: string;
  accent: string;
}

export interface AuditRow {
  id: string;
  action: string;
  actorLabel: string;
  entityType: string;
  timestamp: string;
}

function CountUpNumber({ target }: { target: number }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 600;
    let raf = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return <>{display.toLocaleString("en-IN")}</>;
}

export function OverviewAnimated({
  firstName,
  roleLabel,
  employeeCode,
  cards,
  isAdmin,
  recentAuditLogs,
}: {
  firstName: string;
  roleLabel: string;
  employeeCode: string;
  cards: OverviewCard[];
  isAdmin: boolean;
  recentAuditLogs: AuditRow[];
}) {
  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C9A45C]">
            Intake Research Terminal
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight">
            Welcome back, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Role: <span className="font-medium text-[var(--text-primary)]">{roleLabel}</span> · Code:{" "}
            <span className="tabular-nums font-medium">{employeeCode}</span>
          </p>
        </div>

        <motion.span
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.15, duration: 0.2 }}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#0F8A6A]/30 bg-[#0F8A6A]/10 px-3 py-1 text-xs font-medium text-[#0F8A6A]"
        >
          <span className="h-2 w-2 rounded-full bg-[#0F8A6A] animate-pulse" />
          Session Verified (IST)
        </motion.span>
      </motion.div>

      {/* Animated KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, idx) => {
          const Icon = ICON_MAP[card.icon];
          return (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.06, duration: 0.25, ease: "easeOut" }}
              whileHover={{ y: -3 }}
            >
              <Link
                href={card.href}
                className="group relative block overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[#C9A45C]/70 hover:shadow-lg"
              >
                <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#C9A45C]/60 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    {card.label}
                  </span>
                  <div className="flex items-center gap-1">
                    <Icon className={`h-4 w-4 ${card.accent}`} />
                    <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)] opacity-0 transition group-hover:opacity-100" />
                  </div>
                </div>
                <p className="font-display mt-3 text-3xl font-semibold tabular-nums">
                  {typeof card.value === "number" ? (
                    <CountUpNumber target={card.value} />
                  ) : (
                    card.value
                  )}
                </p>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Admin Audit Trail Preview */}
      {isAdmin && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.24, duration: 0.28 }}
          className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold">Recent Security Audit Log</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Immutable server-side record of logins, access, and state changes
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-6 py-3 font-medium">Action</th>
                  <th className="px-6 py-3 font-medium">Actor</th>
                  <th className="px-6 py-3 font-medium">Entity</th>
                  <th className="px-6 py-3 font-medium">Timestamp (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {recentAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-8 text-center text-xs text-[var(--text-muted)]">
                      No audit events recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentAuditLogs.map((log, i) => (
                    <motion.tr
                      key={log.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.28 + i * 0.04, duration: 0.2 }}
                      className="hover:bg-[var(--bg-muted)]/30"
                    >
                      <td className="px-6 py-3 font-medium">{log.action}</td>
                      <td className="px-6 py-3 text-[var(--text-secondary)]">
                        {log.actorLabel}
                      </td>
                      <td className="px-6 py-3 text-[var(--text-secondary)]">{log.entityType}</td>
                      <td className="px-6 py-3 text-[var(--text-muted)] tabular-nums">
                        {log.timestamp}
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}
    </div>
  );
}

