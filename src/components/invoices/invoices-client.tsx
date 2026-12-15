"use client";

import { useState } from "react";
import { Download, IndianRupee, X, Loader2 } from "lucide-react";
import { Pagination } from "@/components/shared/pagination";
import { formatISTDate } from "@/lib/utils/date";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: string;
  issuedAt: string | Date;
  client: { clientCode: string; name: string; mobile: string };
  service: { name: string; durationDays: number };
}

export function InvoicesClient({ initialInvoices }: { initialInvoices: InvoiceRow[] }) {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [page, setPage] = useState(1);
  const pageSize = 15;
  const [payInvoice, setPayInvoice] = useState<InvoiceRow | null>(null);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState("UPI");
  const [transactionRef, setTransactionRef] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const res = await fetch("/api/invoices");
    if (res.ok) {
      const data = await res.json();
      setInvoices(data.invoices ?? []);
    }
  }

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payInvoice) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/invoices/${payInvoice.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          mode,
          transactionRef,
        }),
      });
      if (res.ok) {
        setPayInvoice(null);
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          Invoices &amp; Payments
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Sequential GST invoices, PDF downloads, and payment-gated service activation.
        </p>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-muted)]/50 text-xs uppercase tracking-wider text-[var(--text-muted)]">
            <tr>
              <th className="px-5 py-3 font-medium">Invoice #</th>
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Service</th>
              <th className="px-5 py-3 font-medium">Total / Paid</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {invoices.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-xs text-[var(--text-muted)]">
                  No invoices generated yet. Generate one from the Clients page.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[var(--bg-muted)]/30">
                  <td className="px-5 py-3.5">
                    <p className="font-medium tabular-nums">{inv.invoiceNumber}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {formatISTDate(inv.issuedAt)}
                    </p>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-medium">{inv.client.name}</p>
                    <p className="text-xs text-[var(--text-muted)] tabular-nums">
                      {inv.client.clientCode}
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-xs">
                    {inv.service.name} ({inv.service.durationDays}d)
                  </td>
                  <td className="px-5 py-3.5 tabular-nums text-xs">
                    <span className="font-semibold">
                      ₹{Number(inv.totalAmount).toLocaleString("en-IN")}
                    </span>{" "}
                    / ₹{Number(inv.paidAmount).toLocaleString("en-IN")}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        inv.paymentStatus === "PAID"
                          ? "bg-[#0F8A6A]/15 text-[#0F8A6A]"
                          : "bg-[#C9A45C]/20 text-[#C9A45C]"
                      }`}
                    >
                      {inv.paymentStatus}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2">
                    <a
                      href={`/api/invoices/${inv.id}/pdf`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 py-1 text-xs hover:bg-[var(--bg-muted)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </a>
                    {inv.paymentStatus !== "PAID" && (
                      <button
                        type="button"
                        onClick={() => {
                          setPayInvoice(inv);
                          setAmount(
                            String(Number(inv.totalAmount) - Number(inv.paidAmount))
                          );
                          setTransactionRef("");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#C9A45C] px-2.5 py-1 text-xs font-semibold text-[#0A1A33] cursor-pointer"
                      >
                        <IndianRupee className="h-3.5 w-3.5" />
                        Pay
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
          totalPages={Math.max(1, Math.ceil(invoices.length / pageSize))}
          totalItems={invoices.length}
          onPageChange={setPage}
        />
      </div>

      {payInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
          <div className="vip-glass w-full max-w-md rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">
                Record Payment · {payInvoice.invoiceNumber}
              </h2>
              <button type="button" onClick={() => setPayInvoice(null)} className="p-1">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handlePayment} className="space-y-3.5">
              <input
                type="number"
                required
                step="0.01"
                placeholder="Amount (INR)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              >
                <option value="UPI">UPI</option>
                <option value="NETBANKING">NetBanking</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="GATEWAY">Razorpay Gateway</option>
              </select>
              <input
                placeholder="Transaction Reference / UTR"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F8A6A] py-2.5 text-sm font-semibold text-white cursor-pointer"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Payment
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

