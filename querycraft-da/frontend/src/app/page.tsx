"use client";

import { useRef, useState } from "react";
import { Database, FilePlus2, Upload } from "lucide-react";
import SchemaSidebar from "@/components/SchemaSidebar";
import SqlWorkspace, { type QueryHistoryItem } from "@/components/SqlWorkspace";
import {
  addTableToSession,
  createSqlSession,
  explainSqlQuery,
  exportQueryFile,
  loadDemoDb,
  runNlToSql,
  runSqlQuery,
  type QueryResult,
  type SessionInfo,
} from "@/lib/api";

export default function HomePage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [sql, setSql] = useState("");
  const [result, setResult] = useState<QueryResult | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [history, setHistory] = useState<QueryHistoryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pushHistory = (label: string, res: QueryResult) => {
    setHistory((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        label,
        sql: res.sql,
        rowCount: res.row_count,
        elapsedMs: res.elapsed_ms,
        timestamp: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 19),
    ]);
  };

  const initSession = async (fn: () => Promise<SessionInfo>) => {
    setBusy(true);
    setError(null);
    try {
      const info = await fn();
      setSession(info);
      setHistory([]);
      const firstSql =
        info.templates[0]?.sql || `SELECT * FROM ${info.schema.tables[0]?.name} LIMIT 20;`;
      setSql(firstSql);
      setExplanation(null);
      const res = await runSqlQuery(info.session_id, firstSql);
      setResult(res);
      pushHistory("Initial preview", res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to initialize SQL database");
    } finally {
      setBusy(false);
    }
  };

  const handleRunSql = async (customSql?: string, label = "Custom SQL") => {
    if (!session) return;
    const queryText = customSql ?? sql;
    setBusy(true);
    setError(null);
    try {
      const res = await runSqlQuery(session.session_id, queryText);
      setResult(res);
      pushHistory(label, res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "SQL execution failed");
    } finally {
      setBusy(false);
    }
  };

  const handleExplainSql = async () => {
    if (!session || !sql.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await explainSqlQuery(session.session_id, sql);
      setExplanation(res.explanation);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not explain SQL");
    } finally {
      setBusy(false);
    }
  };

  const handleAskNl = async (question: string) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const res = await runNlToSql(session.session_id, question);
      setSql(res.result.sql);
      setExplanation(res.explanation);
      setResult(res.result);
      pushHistory(`"${question}"`, res.result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not translate question to SQL");
    } finally {
      setBusy(false);
    }
  };

  const handleAddTable = async (file: File) => {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await addTableToSession(session.session_id, file);
      setSession(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add table");
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async (format: "csv" | "excel") => {
    if (!session || !sql.trim()) return;
    try {
      const blob = await exportQueryFile(session.session_id, sql, format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = format === "csv" ? "query_result.csv" : "query_result.xlsx";
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    }
  };

  return (
    <div className="min-h-screen bg-[#11131a] text-[#f3f4f6]">
      <header className="sticky top-0 z-30 border-b border-[#272a36] bg-[#11131a]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="text-base font-bold tracking-tight text-[#f59e0b]">
              QueryCraft DA
            </span>
            <span className="hidden text-xs text-[#9ca3af] sm:inline">
              Plain-English to SQL &amp; BI Studio
            </span>
          </div>
          {session && (
            <button
              onClick={() => {
                setSession(null);
                setResult(null);
                setHistory([]);
                setError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#272a36] bg-[#181b24] px-3 py-1.5 text-xs font-medium text-[#f3f4f6] hover:border-[#f59e0b]"
            >
              <FilePlus2 className="h-3.5 w-3.5 text-[#f59e0b]" />
              New database session
            </button>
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
            <h1 className="text-3xl font-bold tracking-tight text-[#f3f4f6] sm:text-4xl">
              Ask questions in English or write real SQL
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#9ca3af]">
              Upload one or more CSV, Excel, or JSON files to spin up a live SQL database. Run multi-table JOINs, window functions, auto-chart results, and pin insights to a dashboard.
            </p>

            <div
              onClick={() => inputRef.current?.click()}
              className="mt-8 cursor-pointer rounded-xl border-2 border-dashed border-[#272a36] bg-[#181b24] p-10 text-center transition hover:border-[#f59e0b]"
            >
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".csv,.xlsx,.xls,.json"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    initSession(() => createSqlSession(e.target.files!));
                  }
                }}
              />
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-lg bg-[#f59e0b]/15 text-[#f59e0b]">
                <Upload className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-[#f3f4f6]">
                {busy ? "Loading SQL tables..." : "Select 1 or more CSV, Excel, or JSON files"}
              </p>
              <p className="mt-1 text-xs text-[#9ca3af]">
                Each file becomes a SQL table you can query &amp; JOIN
              </p>
            </div>

            <div className="mt-8 rounded-xl border border-[#272a36] bg-[#181b24] p-5">
              <p className="text-sm font-semibold text-[#f3f4f6]">
                Or try the built-in 3-table Retail SQL Database
              </p>
              <p className="mt-0.5 text-xs text-[#9ca3af]">
                Loads <code className="text-[#38bdf8]">orders</code>,{" "}
                <code className="text-[#38bdf8]">customers</code>, and{" "}
                <code className="text-[#38bdf8]">products</code> ready for JOINs and window functions.
              </p>
              <button
                disabled={busy}
                onClick={() => initSession(loadDemoDb)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#f59e0b] px-4 py-2.5 text-xs font-bold text-[#11131a] hover:bg-[#fbbf24] disabled:opacity-50"
              >
                <Database className="h-4 w-4" />
                Load 3-table Retail Demo
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
            <div className="lg:col-span-1">
              <SchemaSidebar
                sessionId={session.session_id}
                tables={session.schema.tables}
                relationships={session.schema.relationships}
                onPreviewTable={(t) => {
                  const previewSql = `SELECT *\nFROM ${t}\nLIMIT 25;`;
                  setSql(previewSql);
                  setExplanation(null);
                  handleRunSql(previewSql, `Preview ${t}`);
                }}
                onAddTable={handleAddTable}
              />
            </div>
            <div className="lg:col-span-3">
              <SqlWorkspace
                sql={sql}
                onSqlChange={setSql}
                templates={session.templates}
                result={result}
                explanation={explanation}
                history={history}
                busy={busy}
                onRunSql={(custom) => handleRunSql(custom)}
                onExplainSql={handleExplainSql}
                onAskNl={handleAskNl}
                onExport={handleExport}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
