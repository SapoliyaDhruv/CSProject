"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, Download, FilePlus2, FileSpreadsheet, Lightbulb, Sliders, Upload } from "lucide-react";
import ConclusionsView from "@/components/ConclusionsView";
import SegmentsView from "@/components/SegmentsView";
import SimulatorView from "@/components/SimulatorView";
import {
  askDataQuestion,
  listSamples,
  loadSample,
  refreshInsights,
  refreshSegments,
  runBatchPredict,
  runGoalSeek,
  runWhatIf,
  uploadDataset,
  type SampleDataset,
  type SessionPayload,
  type WhatIfResult,
} from "@/lib/api";

type TabId = "conclusions" | "segments" | "simulator";

export default function HomePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [samples, setSamples] = useState<SampleDataset[]>([]);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [simResult, setSimResult] = useState<WhatIfResult | null>(null);
  const [tab, setTab] = useState<TabId>("conclusions");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listSamples().then(setSamples).catch(() => {});
  }, []);

  const handleLoad = async (fn: () => Promise<SessionPayload>) => {
    setError(null);
    setBusy(true);
    try {
      const data = await fn();
      setSession(data);
      setSimResult(null);
      setTab("conclusions");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to analyze dataset");
    } finally {
      setBusy(false);
    }
  };

  const handleTargetChange = async (target: string) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const res = await refreshInsights(session.session_id, target);
      setSession({
        ...session,
        insights: res.insights,
        simulator_schema: res.simulator_schema,
      });
      setSimResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update target");
    } finally {
      setBusy(false);
    }
  };

  const handleKChange = async (k: number) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const segs = await refreshSegments(session.session_id, k);
      setSession({ ...session, segments: segs });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update groups");
    } finally {
      setBusy(false);
    }
  };

  const handleSimulate = async (target: string, inputs: Record<string, string | number>) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const res = await runWhatIf(session.session_id, target, inputs);
      setSimResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Simulation failed");
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "conclusions", label: "1. Executive conclusions", icon: <Lightbulb className="h-4 w-4" /> },
    { id: "segments", label: "2. Segment explorer", icon: <Compass className="h-4 w-4" /> },
    { id: "simulator", label: "3. What-If simulator", icon: <Sliders className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#0f172a] text-[#f8fafc]">
      <header className="sticky top-0 z-30 border-b border-[#334155] bg-[#0f172a]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-tight text-[#10b981]">
              InsightForge DA
            </span>
            <span className="hidden text-xs text-[#94a3b8] sm:inline">
              Automated Pattern Discovery &amp; Conclusions
            </span>
          </div>
          {session && (
            <div className="flex items-center gap-3">
              <span className="hidden font-mono text-xs text-[#94a3b8] sm:inline">
                {session.meta.filename} ({session.meta.rows} rows × {session.meta.columns} cols)
              </span>
              <a
                href={`/api/sessions/${session.session_id}/export/report`}
                download
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#10b981] px-3 py-1.5 text-xs font-bold text-[#0f172a] hover:bg-[#34d399]"
              >
                <Download className="h-3.5 w-3.5" />
                HTML Report
              </a>
              <button
                onClick={() => {
                  setSession(null);
                  setSimResult(null);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#1e293b] px-3 py-1.5 text-xs font-medium text-[#f8fafc] hover:border-[#10b981]"
              >
                <FilePlus2 className="h-3.5 w-3.5 text-[#10b981]" />
                Analyze another file
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-5 rounded-xl border border-[#fb7185]/40 bg-[#fb7185]/10 px-4 py-3 text-sm text-[#fecdd3]">
            {error}
          </div>
        )}

        {!session ? (
          <div className="mx-auto max-w-3xl py-10">
            <h1 className="text-3xl font-bold tracking-tight text-[#f8fafc] sm:text-4xl">
              Discover hidden patterns &amp; conclusions automatically
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#94a3b8]">
              Upload any clean CSV, Excel, or JSON dataset (such as a fresh file from DataForge DA) to uncover key drivers, customer segments, anomalies, and run What-If simulations.
            </p>

            <div
              onClick={() => inputRef.current?.click()}
              className="mt-8 cursor-pointer rounded-xl border-2 border-dashed border-[#334155] bg-[#1e293b] p-10 text-center transition hover:border-[#10b981]"
            >
              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,.xls,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleLoad(() => uploadDataset(f));
                }}
              />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-[#10b981]/15 text-[#10b981]">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-[#f8fafc]">
                {busy ? "Analyzing patterns..." : "Choose a clean CSV, Excel, or JSON file"}
              </p>
              <p className="mt-1 text-xs text-[#94a3b8]">
                Automatically finds drivers, segments, trends, and anomalies
              </p>
            </div>

            {samples.length > 0 && (
              <div className="mt-8 rounded-xl border border-[#334155] bg-[#1e293b] p-5">
                <p className="text-sm font-semibold text-[#f8fafc]">Try a sample clean dataset</p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {samples.map((s) => (
                    <button
                      key={s.name}
                      disabled={busy}
                      onClick={() => handleLoad(() => loadSample(s.name))}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#334155] bg-[#0f172a] px-3.5 py-2 text-sm font-medium text-[#f8fafc] hover:border-[#10b981]"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-[#10b981]" />
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2 border-b border-[#334155] pb-4">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                    tab === t.id
                      ? "bg-[#10b981] text-[#0f172a]"
                      : "border border-[#334155] bg-[#1e293b] text-[#e2e8f0] hover:border-[#10b981]"
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "conclusions" && (
              <ConclusionsView
                insights={session.insights}
                busy={busy}
                onChangeTarget={handleTargetChange}
                onAskQuestion={(q) => askDataQuestion(session.session_id, q)}
              />
            )}
            {tab === "segments" && (
              <SegmentsView
                segments={session.segments}
                busy={busy}
                onChangeK={handleKChange}
              />
            )}
            {tab === "simulator" && (
              <SimulatorView
                schema={session.simulator_schema}
                result={simResult}
                busy={busy}
                onSimulate={handleSimulate}
                onGoalSeek={(target, inputs, desired) =>
                  runGoalSeek(session.session_id, target, inputs, desired)
                }
                onBatchPredict={async (target, file) => {
                  const blob = await runBatchPredict(session.session_id, target, file);
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `scored_${target}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
