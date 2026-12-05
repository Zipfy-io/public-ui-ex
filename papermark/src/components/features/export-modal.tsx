"use client";

import { useState } from "react";

import { toast } from "sonner";

import { generateExport } from "@/mocks/api/export-engine";
import type { ExportArtifact, ExportFormat, ExportRow } from "@/mocks/api/export-engine";
import { simulateAsync } from "@/mocks/simulate-async";

/**
 * Clone-authored companion to `ExportVisitsModal` (no upstream counterpart at
 * pin `ed19717` — upstream's generic export flow was split across per-table
 * `downloadCSV` helpers and the server export job). It renders the same
 * plain-div modal chrome and drives the mock export engine end-to-end:
 * format pick (CSV / Excel workbook) → ~300ms generation → browser download.
 */

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** Rows to serialize into the exported document. */
  rows: ExportRow[];
  /** Download filename without extension (the format decides the suffix). */
  filename: string;
}

const FORMAT_OPTIONS: { value: ExportFormat; label: string; suffix: string }[] = [
  { value: "csv", label: "CSV (comma separated)", suffix: "csv" },
  { value: "xlsx", label: "Excel workbook", suffix: "xls" },
];

export function ExportModal({
  open,
  onClose,
  title = "Export Data",
  rows,
  filename,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>("csv");
  const [generating, setGenerating] = useState(false);

  if (!open) {
    return null;
  }

  const handleGenerate = async () => {
    if (!rows.length) {
      toast.error("No data to export");
      return;
    }

    setGenerating(true);
    const suffix = FORMAT_OPTIONS.find((option) => option.value === format)?.suffix ?? "csv";
    const artifact: ExportArtifact = await generateExport(rows, format);
    await simulateAsync(true);

    const link = window.document.createElement("a");
    link.href = URL.createObjectURL(artifact.blob);
    link.setAttribute("download", `${filename}.${suffix}`);
    link.rel = "noopener noreferrer";
    link.style.display = "none";
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    URL.revokeObjectURL(link.href);

    setGenerating(false);
    toast.success("Export successfully downloaded");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="mx-4 w-full max-w-md rounded-lg bg-white p-6 dark:bg-gray-800">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{title}</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div className="space-y-4">
          <div className="text-sm text-gray-600">
            {rows.length} row{rows.length === 1 ? "" : "s"} will be included in
            the export.
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
              Format
            </p>
            <div className="grid gap-1">
              {FORMAT_OPTIONS.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 rounded-md border border-gray-200 p-3 text-sm transition-colors hover:bg-gray-50 dark:border-gray-700 dark:hover:bg-gray-900"
                >
                  <input
                    type="radio"
                    name="export-format"
                    value={option.value}
                    checked={format === option.value}
                    onChange={() => setFormat(option.value)}
                    className="h-4 w-4 accent-[#111827]"
                  />
                  {option.label}
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4 dark:border-gray-700">
            <button
              onClick={() => void handleGenerate()}
              disabled={generating}
              className="flex w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-primary-foreground transition-colors hover:bg-primary/80 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {generating ? (
                <>
                  <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-b-2 border-primary-foreground"></span>
                  Generating export...
                </>
              ) : (
                "Generate Export"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
