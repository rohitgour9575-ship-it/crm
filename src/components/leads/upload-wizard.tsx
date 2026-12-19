"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
  AlertTriangle,
} from "lucide-react";

interface PreviewResponse {
  fileName: string;
  headers: string[];
  mapping: Record<string, string>;
  summary: {
    totalRows: number;
    validCount: number;
    invalidCount: number;
    duplicateInFile: number;
    alreadyInDb: number;
    suppressedCount: number;
  };
  validRows: unknown[];
  errorRows: { rowNumber: number; name: string; mobile: string; reason: string }[];
}

export function UploadWizard({
  onClose,
  onImported,
}: {
  onClose: () => void;
  onImported: () => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [importedCount, setImportedCount] = useState<number | null>(null);

  async function handleFilePreview(selectedFile: File, customMapping?: Record<string, string>) {
    setError(null);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (customMapping) {
        formData.append("mapping", JSON.stringify(customMapping));
      }
      const res = await fetch("/api/leads/upload/preview", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to parse file");
        setLoading(false);
        return;
      }
      setFile(selectedFile);
      setPreview(data);
      setMapping(data.mapping ?? {});
      setStep(2);
    } catch {
      setError("Network error while parsing file");
    } finally {
      setLoading(false);
    }
  }

  async function downloadErrorReport() {
    if (!preview || preview.errorRows.length === 0) return;
    const res = await fetch("/api/leads/upload/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ errorRows: preview.errorRows }),
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "lead-upload-errors.xlsx";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleConfirm() {
    if (!preview || preview.validRows.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/leads/upload/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: preview.fileName,
          summary: preview.summary,
          validRows: preview.validRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Import failed");
        setLoading(false);
        return;
      }
      setImportedCount(data.insertedCount);
      setStep(3);
      onImported();
    } catch {
      setError("Network error during import");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1A33]/60 p-4 backdrop-blur-sm">
      <div className="vip-glass w-full max-w-2xl rounded-2xl border border-[var(--border-strong)] p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold">Bulk Lead Upload Wizard</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Supports .xlsx and .csv · Indian 10-digit mobile &amp; PAN encryption
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-[#B3364A]/15 px-4 py-3 text-xs text-[#B3364A]">
            {error}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-3">
                <FileSpreadsheet className="h-5 w-5 text-[#0F8A6A]" />
                <div>
                  <p className="text-sm font-medium">1. Download Sample Template</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Columns: Name, Address, Number, Gmail, Pancard, State, City
                  </p>
                </div>
              </div>
              <a
                href="/api/leads/template"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-muted)]"
              >
                <Download className="h-3.5 w-3.5" />
                Template
              </a>
            </div>

            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files[0];
                if (dropped) handleFilePreview(dropped);
              }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#C9A45C]/50 bg-[var(--bg-surface)]/70 p-10 text-center cursor-pointer hover:border-[#C9A45C] transition"
            >
              {loading ? (
                <Loader2 className="h-8 w-8 animate-spin text-[#C9A45C]" />
              ) : (
                <Upload className="h-8 w-8 text-[#C9A45C]" />
              )}
              <p className="mt-3 text-sm font-medium">
                {loading ? "Validating & checking duplicates..." : "2. Drag & drop .xlsx or .csv here"}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">or click to browse from computer</p>
              <input
                type="file"
                accept=".xlsx,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFilePreview(f);
                }}
              />
            </label>
          </div>
        )}

        {step === 2 && preview && (
          <div className="space-y-5">
            {/* Column Mapping */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Column Mapping ({preview.fileName})
                </p>
                <button
                  type="button"
                  onClick={() => file && handleFilePreview(file, mapping)}
                  className="text-xs font-medium text-[#2447A8] hover:underline cursor-pointer"
                >
                  Re-validate Mapping
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {(["name", "mobile", "email", "pan", "address", "city", "state", "pin"] as const).map(
                  (field) => (
                    <div key={field}>
                      <label className="block text-[11px] font-medium capitalize text-[var(--text-secondary)] mb-1">
                        {field} {field === "name" || field === "mobile" ? "*" : ""}
                      </label>
                      <select
                        value={mapping[field] ?? ""}
                        onChange={(e) =>
                          setMapping((prev) => ({ ...prev, [field]: e.target.value }))
                        }
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-1 text-xs"
                      >
                        <option value="">-- Skip --</option>
                        {preview.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  )
                )}
              </div>
            </div>

            {/* Preview Counts */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div className="rounded-xl border border-[#0F8A6A]/30 bg-[#0F8A6A]/10 p-3">
                <p className="text-[11px] text-[#0F8A6A]">Valid</p>
                <p className="font-display text-xl font-semibold tabular-nums text-[#0F8A6A]">
                  {preview.summary.validCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#B3364A]/30 bg-[#B3364A]/10 p-3">
                <p className="text-[11px] text-[#B3364A]">Invalid</p>
                <p className="font-display text-xl font-semibold tabular-nums text-[#B3364A]">
                  {preview.summary.invalidCount}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] text-[var(--text-muted)]">File Dupes</p>
                <p className="font-display text-xl font-semibold tabular-nums">
                  {preview.summary.duplicateInFile}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] text-[var(--text-muted)]">In DB</p>
                <p className="font-display text-xl font-semibold tabular-nums">
                  {preview.summary.alreadyInDb}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <p className="text-[11px] text-[var(--text-muted)]">Suppressed</p>
                <p className="font-display text-xl font-semibold tabular-nums">
                  {preview.summary.suppressedCount}
                </p>
              </div>
            </div>

            {preview.errorRows.length > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-[#C9A45C]/40 bg-[var(--brand-gold-soft)] px-4 py-3">
                <div className="flex items-center gap-2 text-xs">
                  <AlertTriangle className="h-4 w-4 text-[#C9A45C]" />
                  <span>{preview.errorRows.length} rows were rejected.</span>
                </div>
                <button
                  type="button"
                  onClick={downloadErrorReport}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium border border-[var(--border-subtle)] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Error Report
                </button>
              </div>
            )}

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={loading || preview.summary.validCount === 0}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 rounded-xl bg-[#C9A45C] px-5 py-2 text-sm font-semibold text-[#0A1A33] disabled:opacity-50 cursor-pointer"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirm Import ({preview.summary.validCount} leads)
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="py-8 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#0F8A6A]" />
            <h3 className="font-display text-2xl font-semibold">
              {importedCount} Leads Imported
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              PAN numbers are encrypted at rest and masked in the UI. Import history has been recorded.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#C9A45C] px-6 py-2.5 text-sm font-semibold text-[#0A1A33] cursor-pointer"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

