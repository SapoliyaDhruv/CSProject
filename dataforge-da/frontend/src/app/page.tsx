"use client";

import { useEffect, useState } from "react";
import { BarChart3, Download, FilePlus2, Wrench } from "lucide-react";
import CleaningStudio from "@/components/CleaningStudio";
import DataPreview from "@/components/DataPreview";
import ExportPanel from "@/components/ExportPanel";
import HealthDashboard from "@/components/HealthDashboard";
import UploadZone from "@/components/UploadZone";
import VisualDiagnostics from "@/components/VisualDiagnostics";
import {
  applyCleanStep,
  applyPreset,
  fetchPreview,
  importPipelineJson,
  listPresets,
  listSamples,
  loadSample,
  resetSession,
  runAutoClean,
  runNaturalLanguageClean,
  savePreset,
  undoStep,
  uploadCsv,
  type PresetItem,
  type PreviewData,
  type SampleDataset,
  type SessionData,
} from "@/lib/api";

type ViewId = "workspace" | "audit" | "export";

export default function HomePage() {
  const [samples, setSamples] = useState<SampleDataset[]>([]);
  const [presets, setPresets] = useState<PresetItem[]>([]);
  const [session, setSession] = useState<SessionData | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [activeView, setActiveView] = useState<ViewId>("workspace");
  const [busy, setBusy] = useState(false);
  const [wakingServer, setWakingServer] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setWakingServer(true), 2500);
    fetch("/api/health")
      .finally(() => {
        clearTimeout(timer);
        setWakingServer(false);
      });
    listSamples()
      .then(setSamples)
      .catch(() => {});
    listPresets()
      .then(setPresets)
      .catch(() => {});
  }, []);

  const refreshPreview = async (sid: string, page = 1) => {
    const p = await fetchPreview(sid, page, 25);
    setPreview(p);
  };

  const handleSessionUpdate = async (data: SessionData) => {
    setSession(data);
    await refreshPreview(data.session_id, 1);
  };

  const runAction = async (fn: () => Promise<SessionData>) => {
    setError(null);
    setBusy(true);
    try {
      const data = await fn();
      await handleSessionUpdate(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePreset = async (name: string) => {
    if (!session) return;
    setError(null);
    try {
      await savePreset(session.session_id, name);
      const updated = await listPresets();
      setPresets(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save preset");
    }
  };

  const views: { id: ViewId; label: string; icon: React.ReactNode }[] = [
    { id: "workspace", label: "1. Clean & preview", icon: <Wrench className="h-4 w-4" /> },
    { id: "audit", label: "2. Column health & charts", icon: <BarChart3 className="h-4 w-4" /> },
    { id: "export", label: "3. Download fresh data", icon: <Download className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#1a2332] text-[#f1faee]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#314159] bg-[#151d29]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-tight text-[#f1faee]">
              DataForge DA
            </span>
            <span className="hidden text-xs text-[#a8dadc]/80 sm:inline">
              Data Cleaning Workbench
            </span>
          </div>

          {session && (
            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-xs text-[#a8dadc] sm:inline">
                {session.meta.filename} ({session.profile.overview.rows} rows ×{" "}
                {session.profile.overview.columns} cols)
              </span>
              <button
                onClick={() => {
                  setSession(null);
                  setPreview(null);
                  setError(null);
                  setActiveView("workspace");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#314159] bg-[#222d3f] px-3 py-1.5 text-xs font-medium text-[#f1faee] hover:border-[#2d8b8b]"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-[#a8dadc]" />
                Upload another file
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {wakingServer && (
          <div className="mb-4 rounded-xl border border-[#2d8b8b]/40 bg-[#2d8b8b]/15 px-4 py-2.5 text-xs text-[#a8dadc]">
            Waking up the free-tier backend server (may take ~30 seconds on first visit)...
          </div>
        )}
        {error && (
          <div className="mb-5 rounded-xl border border-[#fb7185]/40 bg-[#fb7185]/10 px-4 py-3 text-sm text-[#fecdd3]">
            {error}
          </div>
        )}

        {!session ? (
          <UploadZone
            samples={samples}
            loading={busy}
            onUploadFile={(file, sheet) => runAction(() => uploadCsv(file, sheet))}
            onSelectSample={(name) => runAction(() => loadSample(name))}
            onClientError={(msg) => setError(msg)}
          />
        ) : (
          <div className="space-y-6">
            {/* Compact Health Summary Strip */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#314159] bg-[#222d3f] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-6">
                <div>
                  <span className="text-xs text-[#a8dadc]">Health score</span>
                  <div className="font-mono text-xl font-bold text-[#a8dadc]">
                    {session.profile.overview.quality_score} / 100
                  </div>
                </div>
                <div>
                  <span className="text-xs text-[#a8dadc]/80">Empty cells</span>
                  <div className="font-mono text-base font-semibold text-[#f1faee]">
                    {session.profile.overview.total_missing} ({session.profile.overview.missing_pct}%)
                  </div>
                </div>
                <div>
                  <span className="text-xs text-[#a8dadc]/80">Duplicate rows</span>
                  <div className="font-mono text-base font-semibold text-[#f1faee]">
                    {session.profile.overview.duplicate_rows}
                  </div>
                </div>
              </div>

              {/* 3-Step Navigation */}
              <div className="flex flex-wrap gap-2">
                {views.map((v) => {
                  const active = activeView === v.id;
                  return (
                    <button
                      key={v.id}
                      onClick={() => setActiveView(v.id)}
                      className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-[#2d8b8b] text-[#f1faee]"
                          : "border border-[#314159] bg-[#151d29] text-[#a8dadc] hover:border-[#2d8b8b] hover:text-[#f1faee]"
                      }`}
                    >
                      {v.icon}
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeView === "workspace" && (
              <div className="space-y-6">
                <CleaningStudio
                  columns={session.profile.columns_audit}
                  steps={session.steps}
                  suggestions={session.profile.suggestions}
                  aiSummary={session.profile.ai_summary}
                  presets={presets}
                  canUndo={session.can_undo}
                  busy={busy}
                  onAutoClean={() => runAction(() => runAutoClean(session.session_id))}
                  onNaturalLanguageClean={(instruction) =>
                    runAction(() => runNaturalLanguageClean(session.session_id, instruction))
                  }
                  onImportPipeline={(file) =>
                    runAction(async () => {
                      const txt = await file.text();
                      const parsed = JSON.parse(txt);
                      return importPipelineJson(session.session_id, parsed);
                    })
                  }
                  onSavePreset={handleSavePreset}
                  onApplyPreset={(name) => runAction(() => applyPreset(session.session_id, name))}
                  onUndo={() => runAction(() => undoStep(session.session_id))}
                  onReset={() => runAction(() => resetSession(session.session_id))}
                  onApplyAction={(action, params) =>
                    runAction(() => applyCleanStep(session.session_id, action, params))
                  }
                />
                <DataPreview
                  preview={preview}
                  onPageChange={(p) => refreshPreview(session.session_id, p)}
                />
              </div>
            )}

            {activeView === "audit" && (
              <div className="space-y-6">
                <HealthDashboard
                  sessionId={session.session_id}
                  original={session.original_overview}
                  current={session.profile.overview}
                  columnsAudit={session.profile.columns_audit}
                />
                <VisualDiagnostics
                  visuals={session.profile.visuals}
                  original={session.original_overview}
                  current={session.profile.overview}
                />
              </div>
            )}

            {activeView === "export" && (
              <div className="space-y-6">
                <ExportPanel sessionId={session.session_id} />
                <HealthDashboard
                  original={session.original_overview}
                  current={session.profile.overview}
                  columnsAudit={session.profile.columns_audit}
                />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
