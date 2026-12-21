"use client";

import { useRef, useState } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { inspectExcelSheets, type SampleDataset } from "@/lib/api";

interface UploadZoneProps {
  samples: SampleDataset[];
  loading: boolean;
  onUploadFile: (file: File, sheetName?: string) => void;
  onSelectSample: (name: string) => void;
  onClientError: (msg: string) => void;
}

export default function UploadZone({
  samples,
  loading,
  onUploadFile,
  onSelectSample,
  onClientError,
}: UploadZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [pendingExcel, setPendingExcel] = useState<{ file: File; sheets: string[] } | null>(null);
  const [selectedSheet, setSelectedSheet] = useState("");

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) {
      onClientError(
        "No file was detected. Please click the upload box and select a saved CSV, Excel, or JSON file."
      );
      return;
    }
    const file = files[0];
    if (file.size === 0) {
      onClientError(
        `"${file.name}" is empty (0 bytes). Make sure the file has data and is saved before uploading.`
      );
      return;
    }

    const lower = file.name.toLowerCase();
    if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
      try {
        const info = await inspectExcelSheets(file);
        if (info.sheets.length > 1) {
          setPendingExcel({ file, sheets: info.sheets });
          setSelectedSheet(info.sheets[0]);
          return;
        }
        onUploadFile(file, info.sheets[0]);
        return;
      } catch (e) {
        onClientError(e instanceof Error ? e.message : "Failed to inspect Excel workbook.");
        return;
      }
    }

    onUploadFile(file);
  };

  return (
    <div className="mx-auto max-w-3xl py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-[#f1faee] sm:text-4xl">
          Clean messy data files in minutes
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#a8dadc]">
          Upload any raw CSV, Excel (.xlsx), or JSON file to fix empty cells, duplicates,
          and broken number formats, and export a fresh dataset ready for analysis or ML.
        </p>
      </div>

      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-[#2d8b8b] ${
          dragActive
            ? "border-[#2d8b8b] bg-[#2d8b8b]/15"
            : "border-[#314159] bg-[#222d3f] hover:border-[#2d8b8b]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.txt,.xlsx,.xls,.json"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
          disabled={loading}
        />
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-[#2d8b8b]/20 text-[#a8dadc]">
          <Upload className="h-6 w-6" />
        </div>
        <p className="text-base font-semibold text-[#f1faee]">
          {loading ? "Reading your file..." : "Choose a CSV, Excel, or JSON file or drop it here"}
        </p>
        <p className="mt-1 text-sm text-[#a8dadc]/80">
          Supports CSV (comma, semicolon, tab), Excel (.xlsx / .xls), and JSON
        </p>
      </div>

      {pendingExcel && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2d8b8b]/50 bg-[#222d3f] p-4">
          <div>
            <div className="text-sm font-semibold text-[#f1faee]">
              Select sheet from {pendingExcel.file.name}
            </div>
            <div className="text-xs text-[#a8dadc]/80">
              This workbook has {pendingExcel.sheets.length} sheets.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedSheet}
              onChange={(e) => setSelectedSheet(e.target.value)}
              className="rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs text-[#f1faee]"
            >
              {pendingExcel.sheets.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              disabled={loading}
              onClick={() => {
                onUploadFile(pendingExcel.file, selectedSheet);
                setPendingExcel(null);
              }}
              className="rounded-lg bg-[#2d8b8b] px-4 py-2 text-xs font-semibold text-[#f1faee] hover:bg-[#36a3a3]"
            >
              Load sheet
            </button>
          </div>
        </div>
      )}

      {samples.length > 0 && (
        <div className="mt-8 rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <p className="text-sm font-semibold text-[#f1faee]">
            Try a sample messy dataset
          </p>
          <p className="mt-0.5 text-xs text-[#a8dadc]/80">
            Load one of these pre-built files to test how DataForge cleans real-world data issues.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {samples.map((s) => (
              <button
                key={s.name}
                disabled={loading}
                onClick={() => onSelectSample(s.name)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#314159] bg-[#151d29] px-3.5 py-2 text-sm font-medium text-[#f1faee] transition-colors hover:border-[#2d8b8b] hover:bg-[#1a2332] disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4 text-[#2d8b8b]" />
                {s.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-6 text-center text-xs text-[#a8dadc]/70">
        Privacy note: Uploaded files are processed in-memory for your active session and are not permanently stored.
      </p>
    </div>
  );
}
