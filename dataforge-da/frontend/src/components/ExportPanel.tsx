"use client";

import { useState } from "react";
import { Code2, Download, FileSpreadsheet, FileText, X } from "lucide-react";
import { fetchPythonScript } from "@/lib/api";

interface ExportPanelProps {
  sessionId: string;
}

export default function ExportPanel({ sessionId }: ExportPanelProps) {
  const [scriptText, setScriptText] = useState<string | null>(null);
  const [loadingScript, setLoadingScript] = useState(false);

  const openScriptModal = async (mode: "analysis" | "ml") => {
    setLoadingScript(true);
    try {
      const code = await fetchPythonScript(sessionId, mode);
      setScriptText(code);
    } finally {
      setLoadingScript(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#2d8b8b]/50 bg-[#222d3f] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#a8dadc]">
            <FileSpreadsheet className="h-4 w-4 text-[#4ade80]" />
            Clean Data (Analysis)
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#f1faee]/80">
            Human-readable fresh dataset for Excel, Power BI, Tableau, or SQL.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`/api/sessions/${sessionId}/export/csv?mode=analysis`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2d8b8b] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:bg-[#36a3a3]"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </a>
            <a
              href={`/api/sessions/${sessionId}/export/excel?mode=analysis`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Download className="h-3.5 w-3.5" /> Excel
            </a>
            <a
              href={`/api/sessions/${sessionId}/export/json?mode=analysis`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Download className="h-3.5 w-3.5" /> JSON
            </a>
          </div>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#a8dadc]">
            <FileSpreadsheet className="h-4 w-4 text-[#2d8b8b]" />
            ML-Ready Dataset
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#f1faee]/80">
            One-hot encoded categories and scaled numbers ready for model training.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`/api/sessions/${sessionId}/export/csv?mode=ml`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2d8b8b] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:bg-[#2d8b8b]"
            >
              <Download className="h-3.5 w-3.5" /> ML CSV
            </a>
            <a
              href={`/api/sessions/${sessionId}/export/excel?mode=ml`}
              download
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Download className="h-3.5 w-3.5" /> ML Excel
            </a>
          </div>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f1faee]">
            <FileText className="h-4 w-4 text-[#fbbf24]" />
            Quality Audit Report
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#f1faee]/80">
            Downloadable Before vs. After HTML report with health scores and steps applied.
          </p>
          <a
            href={`/api/sessions/${sessionId}/export/report`}
            download
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
          >
            <Download className="h-3.5 w-3.5" /> Download HTML Report
          </a>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f1faee]">
            <Code2 className="h-4 w-4 text-[#a8dadc]" />
            Code &amp; Pipeline Export
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#f1faee]/80">
            Export as Python script, Jupyter Notebook (.ipynb), or reusable pipeline JSON.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              disabled={loadingScript}
              onClick={() => openScriptModal("analysis")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Code2 className="h-3.5 w-3.5" /> View .py
            </button>
            <a
              href={`/api/sessions/${sessionId}/export/notebook?mode=analysis`}
              download="clean_pipeline.ipynb"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Download className="h-3.5 w-3.5" /> .ipynb
            </a>
            <a
              href={`/api/sessions/${sessionId}/export/pipeline`}
              download="pipeline.json"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Download className="h-3.5 w-3.5" /> JSON
            </a>
          </div>
        </div>
      </div>

      {scriptText !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#314159] bg-[#222d3f] shadow-xl">
            <div className="flex items-center justify-between border-b border-[#314159] px-5 py-3.5">
              <span className="font-mono text-sm font-semibold text-[#f1faee]">
                clean_pipeline.py
              </span>
              <button
                onClick={() => setScriptText(null)}
                aria-label="Close code modal"
                className="rounded-lg p-1 text-[#a8dadc] hover:bg-[#151d29] hover:text-[#f1faee]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="flex-1 overflow-auto bg-[#151d29] p-5 font-mono text-xs leading-relaxed text-[#a8dadc]">
              <code>{scriptText}</code>
            </pre>
          </div>
        </div>
      )}
    </>
  );
}
