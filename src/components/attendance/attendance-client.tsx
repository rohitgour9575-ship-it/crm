"use client";

import { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Coffee,
  LogOut,
  Play,
  Users,
  XCircle,
} from "lucide-react";
import { formatISTDate, formatISTTime } from "@/lib/utils/date";

interface AttendanceRecord {
  id: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  workState: "WORKING" | "ON_BREAK" | "CHECKED_OUT";
  status: string;
  totalBreakMins: number;
  netWorkMins: number;
  isLate: boolean;
  isLongBreak: boolean;
}

interface LeaveBalance {
  id: string;
  allocated: string | number;
  used: string | number;
  carriedOver: string | number;
  leaveType: { id: string; name: string; isPaid: boolean };
}

interface LeaveRequestItem {
  id: string;
  fromDate: string;
  toDate: string;
  daysCount: string | number;
  status: string;
  reason: string;
  leaveType: { name: string };
  employee?: { name: string; employeeCode: string };
}

interface TeamBoardRow {
  id: string;
  name: string;
  employeeCode: string;
  workState: string;
  status: string;
  checkInAt: string | null;
  isLate: boolean;
}

export function AttendanceClient({ isAdmin }: { isAdmin: boolean }) {
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [myLeaves, setMyLeaves] = useState<LeaveRequestItem[]>([]);
  const [teamLeaves, setTeamLeaves] = useState<LeaveRequestItem[]>([]);
  const [teamBoard, setTeamBoard] = useState<TeamBoardRow[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<{ id: string; name: string }[]>([]);
  const [tab, setTab] = useState<"daily" | "leave" | "team">("daily");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [leaveForm, setLeaveForm] = useState({
    leaveTypeId: "",
    fromDate: "",
    toDate: "",
    isHalfDay: false,
    reason: "",
    confirmUnpaid: false,
  });

  async function loadAll() {
    const [attRes, leaveRes] = await Promise.all([
      fetch("/api/attendance/today"),
      fetch("/api/leave"),
    ]);
    if (attRes.ok) {
      const a = await attRes.json();
      setRecord(a.record);
    }
    if (leaveRes.ok) {
      const l = await leaveRes.json();
      setBalances(l.balances ?? []);
      setMyLeaves(l.myRequests ?? []);
      setTeamLeaves(l.teamRequests ?? []);
      setLeaveTypes(l.leaveTypes ?? []);
      if (l.leaveTypes?.length && !leaveForm.leaveTypeId) {
        setLeaveForm((f) => ({ ...f, leaveTypeId: l.leaveTypes[0].id }));
      }
    }
    if (isAdmin) {
      const teamRes = await fetch("/api/attendance/team");
      if (teamRes.ok) {
        const t = await teamRes.json();
        setTeamBoard(t.board ?? []);
      }
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!record?.checkInAt || record.workState === "CHECKED_OUT") return;
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((Date.now() - new Date(record.checkInAt!).getTime()) / 1000) -
          record.totalBreakMins * 60
      );
      setElapsedSec(diff);
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [record]);

  async function handleAction(action: "START_BREAK" | "END_BREAK" | "CHECK_OUT") {
    setErr(null);
    const res = await fetch("/api/attendance/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Action failed");
      return;
    }
    setRecord(data.record);
    if (isAdmin) loadAll();
  }

  async function handleApplyLeave(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/leave", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(leaveForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Leave application failed");
      return;
    }
    setMsg("Leave request submitted.");
    setLeaveForm((f) => ({ ...f, fromDate: "", toDate: "", reason: "", confirmUnpaid: false }));
    loadAll();
  }

  async function handleLeaveDecision(id: string, action: "APPROVE" | "REJECT" | "CANCEL") {
    const res = await fetch(`/api/leave/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) loadAll();
  }

  const hrs = String(Math.floor(elapsedSec / 3600)).padStart(2, "0");
  const mins = String(Math.floor((elapsedSec % 3600) / 60)).padStart(2, "0");
  const secs = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Attendance &amp; Leave
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Server-verified check-in, break tracking, leave balances, and team board.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-2">
        <button
          type="button"
          onClick={() => setTab("daily")}
          className={`rounded-xl px-3.5 py-2 text-sm font-medium cursor-pointer ${
            tab === "daily" ? "bg-[var(--brand-gold-soft)]" : "text-[var(--text-muted)]"
          }`}
        >
          Daily Timer
        </button>
        <button
          type="button"
          onClick={() => setTab("leave")}
          className={`rounded-xl px-3.5 py-2 text-sm font-medium cursor-pointer ${
            tab === "leave" ? "bg-[var(--brand-gold-soft)]" : "text-[var(--text-muted)]"
          }`}
        >
          Leave &amp; Balances
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setTab("team")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium cursor-pointer ${
              tab === "team" ? "bg-[var(--brand-gold-soft)]" : "text-[var(--text-muted)]"
            }`}
          >
            <Users className="h-4 w-4" />
            Live Team Board
          </button>
        )}
      </div>

      {err && (
        <div className="rounded-xl bg-[#B3364A]/15 px-4 py-3 text-xs text-[#B3364A]">{err}</div>
      )}
      {msg && (
        <div className="rounded-xl bg-[#0F8A6A]/15 px-4 py-3 text-xs text-[#0F8A6A]">{msg}</div>
      )}

      {tab === "daily" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Today&apos;s Status
                </p>
                <p className="font-display text-2xl font-semibold mt-1">
                  {record?.workState.replace("_", " ") ?? "Loading..."}
                </p>
              </div>
              <span className="rounded-full bg-[#0F8A6A]/15 px-3 py-1 text-xs font-semibold text-[#0F8A6A]">
                {record?.status ?? "PRESENT"}
              </span>
            </div>

            <div className="rounded-2xl bg-[var(--bg-muted)]/60 p-6 text-center">
              <p className="text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Net Work Timer
              </p>
              <p className="font-display mt-2 text-4xl font-semibold tabular-nums tracking-tight">
                {hrs}:{mins}:{secs}
              </p>
              <p className="mt-2 text-xs text-[var(--text-secondary)] tabular-nums">
                Check-in: {formatISTTime(record?.checkInAt)} · Breaks: {record?.totalBreakMins ?? 0}m
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {record?.workState === "WORKING" && (
                <button
                  type="button"
                  onClick={() => handleAction("START_BREAK")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] py-2.5 text-sm font-medium hover:bg-[var(--bg-muted)] cursor-pointer"
                >
                  <Coffee className="h-4 w-4 text-[#C9A45C]" />
                  Start Break
                </button>
              )}
              {record?.workState === "ON_BREAK" && (
                <button
                  type="button"
                  onClick={() => handleAction("END_BREAK")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#2447A8] py-2.5 text-sm font-medium text-white cursor-pointer"
                >
                  <Play className="h-4 w-4" />
                  End Break
                </button>
              )}
              {record && record.workState !== "CHECKED_OUT" && (
                <button
                  type="button"
                  onClick={() => handleAction("CHECK_OUT")}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#B3364A] py-2.5 text-sm font-medium text-white cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  Check Out
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            <h2 className="font-display text-lg font-semibold mb-4">Leave Balances</h2>
            <div className="grid grid-cols-2 gap-3">
              {balances.map((b) => {
                const left = Number(b.allocated) + Number(b.carriedOver) - Number(b.used);
                return (
                  <div
                    key={b.id}
                    className="rounded-xl border border-[var(--border-subtle)] p-3.5"
                  >
                    <p className="text-xs text-[var(--text-muted)]">{b.leaveType.name}</p>
                    <p className="font-display text-2xl font-semibold tabular-nums mt-1">
                      {left}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      Used {Number(b.used)} / {Number(b.allocated)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === "leave" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleApplyLeave}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold flex items-center gap-2">
              <Calendar className="h-4 w-4 text-[#C9A45C]" />
              Apply for Leave
            </h2>
            <select
              value={leaveForm.leaveTypeId}
              onChange={(e) => setLeaveForm({ ...leaveForm, leaveTypeId: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
            >
              {leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                required
                value={leaveForm.fromDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, fromDate: e.target.value })}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
              <input
                type="date"
                required
                value={leaveForm.toDate}
                onChange={(e) => setLeaveForm({ ...leaveForm, toDate: e.target.value })}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>
            <textarea
              required
              rows={2}
              placeholder="Reason for leave..."
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-[#C9A45C] py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
            >
              Submit Leave Request
            </button>
          </form>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold">
              {isAdmin ? "Team Leave Requests" : "My Leave Requests"}
            </h2>
            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {(isAdmin ? teamLeaves : myLeaves).map((lr) => (
                <div
                  key={lr.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {lr.employee ? `${lr.employee.name} · ` : ""}
                      {lr.leaveType.name} ({lr.daysCount}d)
                    </p>
                    <p className="text-[var(--text-muted)] tabular-nums">
                      {formatISTDate(lr.fromDate)} → {formatISTDate(lr.toDate)} · {lr.status}
                    </p>
                  </div>
                  {isAdmin && lr.status === "PENDING" && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleLeaveDecision(lr.id, "APPROVE")}
                        className="rounded-lg bg-[#0F8A6A]/15 p-1.5 text-[#0F8A6A] cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLeaveDecision(lr.id, "REJECT")}
                        className="rounded-lg bg-[#B3364A]/15 p-1.5 text-[#B3364A] cursor-pointer"
                      >
                        <XCircle className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "team" && isAdmin && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-5 py-3 font-medium">Employee</th>
                <th className="px-5 py-3 font-medium">State</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Check-in (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {teamBoard.map((row) => (
                <tr key={row.id}>
                  <td className="px-5 py-3 font-medium">
                    {row.name}{" "}
                    <span className="text-xs text-[var(--text-muted)]">({row.employeeCode})</span>
                  </td>
                  <td className="px-5 py-3 text-xs">{row.workState.replace("_", " ")}</td>
                  <td className="px-5 py-3 text-xs font-medium">{row.status}</td>
                  <td className="px-5 py-3 text-xs tabular-nums">
                    {formatISTTime(row.checkInAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

