"use client";

import { useState } from "react";
import {
  BarChart3,
  BookOpen,
  Clock,
  Download,
  MessageSquare,
  Pin,
  Play,
  Table2,
  Trash2,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { QueryResult, SqlTemplate } from "@/lib/api";

export interface QueryHistoryItem {
  id: string;
  label: string;
  sql: string;
  rowCount: number;
  elapsedMs: number;
  timestamp: string;
}

interface PinnedCard {
  id: string;
  title: string;
  result: QueryResult;
}

interface SqlWorkspaceProps {
  sql: string;
  onSqlChange: (val: string) => void;
  templates: SqlTemplate[];
  result: QueryResult | null;
  explanation: string | null;
  history: QueryHistoryItem[];
  busy: boolean;
  onRunSql: (customSql?: string) => void;
  onExplainSql: () => void;
  onAskNl: (question: string) => void;
  onExport: (format: "csv" | "excel") => void;
}

export default function SqlWorkspace({
  sql,
  onSqlChange,
  templates,
  result,
  explanation,
  history,
  busy,
  onRunSql,
  onExplainSql,
  onAskNl,
  onExport,
}: SqlWorkspaceProps) {
  const [nlInput, setNlInput] = useState("");
  const [viewMode, setViewMode] = useState<"both" | "table" | "chart">("both");
  const [chartType, setChartType] = useState<"bar" | "line">("bar");
  const [pinned, setPinned] = useState<PinnedCard[]>([]);

  const nlExamples = [
    "Top 3 regions by total revenue",
    "Monthly revenue trend",
    "Average revenue by tier",
    "Rank customers by total revenue",
  ];

  const pinCurrentResult = () => {
    if (!result) return;
    const title = explanation || `Query (${result.row_count} rows)`;
    setPinned((prev) => [{ id: String(Date.now()), title, result }, ...prev]);
  };

  const downloadPinnedSql = () => {
    const content = pinned
      .map((p, i) => `-- ${i + 1}. ${p.title}\n${p.result.sql};\n`)
      .join("\n");
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "saved_queries.sql";
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeChartType =
    result?.chart_hint.type === "line" ? "line" : chartType;

  return (
    <div className="space-y-5">
      {/* 1. Plain-English to SQL Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!nlInput.trim()) return;
          onAskNl(nlInput);
        }}
        className="rounded-xl border border-[#f59e0b]/40 bg-[#181b24] p-4"
      >
        <label className="mb-1.5 flex items-center gap-2 text-xs font-bold text-[#f3f4f6]">
          <MessageSquare className="h-4 w-4 text-[#f59e0b]" />
          Ask in plain English (auto-generates &amp; runs SQL)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={nlInput}
            onChange={(e) => setNlInput(e.target.value)}
            placeholder='e.g. "Top 3 regions by total revenue" or "Monthly revenue trend"'
            className="flex-1 rounded-lg border border-[#272a36] bg-[#11131a] px-3.5 py-2 text-xs text-[#f3f4f6] placeholder:text-[#6b7280] focus:border-[#f59e0b] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !nlInput.trim()}
            className="rounded-lg bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#11131a] hover:bg-[#fbbf24] disabled:opacity-40"
          >
            Generate SQL
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#9ca3af]">Try:</span>
          {nlExamples.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setNlInput(ex);
                onAskNl(ex);
              }}
              className="rounded-md border border-[#272a36] bg-[#11131a] px-2 py-1 text-[11px] text-[#d1d5db] hover:border-[#f59e0b]"
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {/* 2. SQL Editor + Templates + Explain SQL */}
      <div className="rounded-xl border border-[#272a36] bg-[#181b24] p-4">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {templates.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => onSqlChange(tpl.sql)}
                className="rounded-md border border-[#272a36] bg-[#11131a] px-2.5 py-1 text-[11px] font-medium text-[#38bdf8] hover:border-[#38bdf8]"
              >
                {tpl.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy || !sql.trim()}
              onClick={onExplainSql}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#38bdf8]/40 bg-[#11131a] px-3 py-2 text-xs font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/10 disabled:opacity-40"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Explain SQL
            </button>
            <button
              disabled={busy}
              onClick={() => onRunSql()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#f59e0b] px-4 py-2 text-xs font-bold text-[#11131a] hover:bg-[#fbbf24] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {busy ? "Running..." : "Run SQL"}
            </button>
          </div>
        </div>

        <textarea
          rows={6}
          value={sql}
          onChange={(e) => onSqlChange(e.target.value)}
          spellCheck={false}
          className="w-full rounded-lg border border-[#272a36] bg-[#11131a] p-3.5 font-mono text-xs leading-relaxed text-[#fef3c7] focus:border-[#f59e0b] focus:outline-none"
        />

        {explanation && (
          <div className="mt-2.5 rounded-lg border border-[#38bdf8]/30 bg-[#38bdf8]/10 px-3 py-2 text-xs text-[#bae6fd]">
            <strong>Plain-English explanation:</strong> {explanation}
          </div>
        )}
      </div>

      {/* 3. Results: Chart + Table + Pinboard Controls */}
      {result && (
        <div className="space-y-4 rounded-xl border border-[#272a36] bg-[#181b24] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#272a36] pb-3">
            <div className="font-mono text-xs text-[#9ca3af]">
              {result.row_count} row(s) · {result.elapsed_ms} ms
              {result.truncated ? " (capped at 500)" : ""}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {result.chart_hint.can_chart && (
                <>
                  <button
                    onClick={() => setViewMode(viewMode === "both" ? "table" : "both")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#272a36] bg-[#11131a] px-2.5 py-1.5 text-xs text-[#e5e7eb]"
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    {viewMode === "both" ? "Hide Chart" : "Show Chart"}
                  </button>
                  <button
                    onClick={() => setChartType(chartType === "bar" ? "line" : "bar")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#272a36] bg-[#11131a] px-2.5 py-1.5 text-xs text-[#e5e7eb]"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    {chartType === "bar" ? "Bar" : "Line"}
                  </button>
                </>
              )}
              <button
                onClick={pinCurrentResult}
                className="inline-flex items-center gap-1 rounded-lg border border-[#38bdf8]/40 bg-[#11131a] px-2.5 py-1.5 text-xs font-semibold text-[#38bdf8] hover:bg-[#38bdf8]/10"
              >
                <Pin className="h-3.5 w-3.5" /> Pin to Dashboard
              </button>
              <button
                onClick={() => onExport("csv")}
                className="inline-flex items-center gap-1 rounded-lg border border-[#272a36] bg-[#11131a] px-2.5 py-1.5 text-xs text-[#e5e7eb] hover:border-[#f59e0b]"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button
                onClick={() => onExport("excel")}
                className="inline-flex items-center gap-1 rounded-lg border border-[#272a36] bg-[#11131a] px-2.5 py-1.5 text-xs text-[#e5e7eb] hover:border-[#f59e0b]"
              >
                <Download className="h-3.5 w-3.5" /> Excel
              </button>
            </div>
          </div>

          {result.chart_hint.can_chart && viewMode !== "table" && result.chart_hint.x && result.chart_hint.y && (
            <div className="h-56 w-full rounded-lg border border-[#272a36] bg-[#11131a] p-3">
              <ResponsiveContainer width="100%" height="100%">
                {activeChartType === "line" ? (
                  <LineChart data={result.rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#272a36" />
                    <XAxis dataKey={result.chart_hint.x} tick={{ fill: "#9ca3af", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#11131a", borderColor: "#272a36", fontSize: "12px" }} />
                    <Line type="monotone" dataKey={result.chart_hint.y} stroke="#f59e0b" strokeWidth={2} />
                  </LineChart>
                ) : (
                  <BarChart data={result.rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#272a36" />
                    <XAxis dataKey={result.chart_hint.x} tick={{ fill: "#9ca3af", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                    <Tooltip contentStyle={{ backgroundColor: "#11131a", borderColor: "#272a36", fontSize: "12px" }} />
                    <Bar dataKey={result.chart_hint.y} fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}

          <div className="max-h-80 overflow-auto rounded-lg border border-[#272a36]">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#11131a] text-[#9ca3af]">
                <tr>
                  {result.columns.map((c, colIdx) => (
                    <th key={`${c}-${colIdx}`} className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-[#f3f4f6]">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#272a36]">
                {result.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-[#11131a]/60">
                    {result.columns.map((c, colIdx) => (
                      <td key={`${c}-${colIdx}`} className="whitespace-nowrap px-3.5 py-2 font-mono text-[#e5e7eb]">
                        {row[c] === null || row[c] === undefined ? (
                          <span className="text-[#6b7280]">NULL</span>
                        ) : (
                          String(row[c])
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Pinned Mini BI Dashboard */}
      {pinned.length > 0 && (
        <div className="space-y-3 rounded-xl border border-[#38bdf8]/40 bg-[#181b24] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#38bdf8]">
              Pinned BI Dashboard ({pinned.length})
            </h3>
            <button
              onClick={downloadPinnedSql}
              className="inline-flex items-center gap-1 rounded-lg border border-[#272a36] bg-[#11131a] px-3 py-1.5 text-xs font-semibold text-[#f3f4f6] hover:border-[#38bdf8]"
            >
              <Download className="h-3.5 w-3.5" /> Export .sql script
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {pinned.map((card) => (
              <div key={card.id} className="rounded-lg border border-[#272a36] bg-[#11131a] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f3f4f6]">{card.title}</span>
                  <button
                    onClick={() => setPinned((prev) => prev.filter((p) => p.id !== card.id))}
                    className="text-[#6b7280] hover:text-[#fb7185]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {card.result.chart_hint.can_chart && card.result.chart_hint.x && card.result.chart_hint.y ? (
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={card.result.rows}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#272a36" />
                        <XAxis dataKey={card.result.chart_hint.x} tick={{ fill: "#9ca3af", fontSize: 10 }} />
                        <YAxis tick={{ fill: "#9ca3af", fontSize: 10 }} />
                        <Bar dataKey={card.result.chart_hint.y} fill="#38bdf8" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="font-mono text-xs text-[#9ca3af]">
                    {card.result.row_count} rows · {card.result.columns.join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Query History */}
      {history.length > 0 && (
        <div className="rounded-xl border border-[#272a36] bg-[#181b24] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold text-[#f3f4f6]">
            <Clock className="h-4 w-4 text-[#f59e0b]" />
            Query history ({history.length})
          </div>
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#272a36] bg-[#11131a] px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#f3f4f6]">{h.label}</span>
                    <span className="font-mono text-[10px] text-[#9ca3af]">
                      {h.timestamp} · {h.rowCount} rows · {h.elapsedMs} ms
                    </span>
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-[#9ca3af]">
                    {h.sql}
                  </div>
                </div>
                <button
                  onClick={() => {
                    onSqlChange(h.sql);
                    onRunSql(h.sql);
                  }}
                  className="shrink-0 rounded-md border border-[#272a36] bg-[#181b24] px-2.5 py-1 text-[11px] font-semibold text-[#f59e0b] hover:border-[#f59e0b]"
                >
                  Rerun
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
