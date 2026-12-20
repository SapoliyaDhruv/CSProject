"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Lightbulb, MessageSquare, Send, ShieldCheck, TrendingUp } from "lucide-react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AskResult, InsightsData } from "@/lib/api";

interface ConclusionsViewProps {
  insights: InsightsData;
  busy: boolean;
  onChangeTarget: (target: string) => void;
  onAskQuestion: (question: string) => Promise<AskResult>;
}

export default function ConclusionsView({
  insights,
  busy,
  onChangeTarget,
  onAskQuestion,
}: ConclusionsViewProps) {
  const [question, setQuestion] = useState("");
  const [askResult, setAskResult] = useState<AskResult | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAskError(null);
    try {
      const res = await onAskQuestion(question);
      setAskResult(res);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "Could not answer question");
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Target Selector + Model Confidence */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {insights.available_targets.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#334155] bg-[#1e293b] px-5 py-3.5 lg:col-span-2">
            <div>
              <div className="text-sm font-semibold text-[#f8fafc]">
                Main outcome being explained
              </div>
              <div className="text-xs text-[#94a3b8]">
                Change this to see what drives a different column in your dataset.
              </div>
            </div>
            <select
              disabled={busy}
              value={insights.target_column ?? ""}
              onChange={(e) => onChangeTarget(e.target.value)}
              className="rounded-lg border border-[#334155] bg-[#0f172a] px-3 py-2 text-xs font-semibold text-[#10b981]"
            >
              {insights.available_targets.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        )}

        {insights.model_metrics && (
          <div className="flex items-center justify-between rounded-xl border border-[#334155] bg-[#1e293b] px-5 py-3.5">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[#94a3b8]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10b981]" />
                {insights.model_metrics.best_model ?? "Best Model"} · {insights.model_metrics.score_label}
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-[#10b981]">
                {insights.model_metrics.score_pct}%
              </div>
            </div>
            <span className="rounded-md bg-[#10b981]/15 px-2.5 py-1 text-xs font-semibold text-[#10b981]">
              {insights.model_metrics.confidence} confidence
            </span>
          </div>
        )}
      </div>

      {/* Sanity Checks & Leakage Warnings */}
      {insights.warnings && insights.warnings.length > 0 && (
        <div className="rounded-xl border border-[#fbbf24]/40 bg-[#fbbf24]/10 p-4">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-bold text-[#fbbf24]">
            <AlertTriangle className="h-4 w-4" />
            Data sanity &amp; reliability notes
          </div>
          <ul className="space-y-1 text-xs text-[#fef3c7]">
            {insights.warnings.map((w, i) => (
              <li key={i}>&bull; {w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Recommended Actions */}
      {insights.recommendations && insights.recommendations.length > 0 && (
        <div className="rounded-xl border border-[#38bdf8]/40 bg-[#38bdf8]/10 p-5">
          <h3 className="mb-2.5 text-sm font-bold text-[#38bdf8]">
            Recommended next actions
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[#e2e8f0]">
            {insights.recommendations.map((rec, i) => (
              <li key={i}>&bull; {rec}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Model Comparison Leaderboard */}
      {insights.leaderboard && insights.leaderboard.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#334155] bg-[#1e293b]">
          <div className="border-b border-[#334155] px-5 py-3">
            <h3 className="text-sm font-semibold text-[#f8fafc]">
              Model comparison leaderboard
            </h3>
            <p className="text-xs text-[#94a3b8]">
              4 models benchmarked with cross-validation; the top model powers the What-If Simulator.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0f172a] text-[#94a3b8]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Model</th>
                  <th className="px-4 py-2.5 font-semibold">Metric</th>
                  <th className="px-4 py-2.5 font-semibold">CV Score</th>
                  <th className="px-4 py-2.5 font-semibold">Train Time</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#334155]">
                {insights.leaderboard.map((row) => (
                  <tr key={row.model}>
                    <td className="px-4 py-2.5 font-semibold text-[#f8fafc]">{row.model}</td>
                    <td className="px-4 py-2.5 text-[#94a3b8]">{row.metric}</td>
                    <td className="px-4 py-2.5 font-mono text-[#10b981]">{row.score_pct}%</td>
                    <td className="px-4 py-2.5 font-mono text-[#94a3b8]">{row.training_ms} ms</td>
                    <td className="px-4 py-2.5">
                      {row.is_best ? (
                        <span className="rounded bg-[#10b981]/20 px-2 py-0.5 text-[11px] font-semibold text-[#10b981]">
                          Active Best
                        </span>
                      ) : (
                        <span className="text-[#94a3b8]">Benchmarked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Ask Your Data Q&A */}
      <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-5">
        <form onSubmit={handleAsk} className="space-y-2.5">
          <label className="flex items-center gap-2 text-sm font-semibold text-[#f8fafc]">
            <MessageSquare className="h-4 w-4 text-[#38bdf8]" />
            Ask your data a question
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='e.g. "average revenue by region" or "count by tier"'
              className="flex-1 rounded-lg border border-[#334155] bg-[#0f172a] px-3.5 py-2 text-xs text-[#f8fafc] placeholder:text-[#94a3b8]/60"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#7dd3fc] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" /> {asking ? "Asking..." : "Ask"}
            </button>
          </div>
        </form>
        {askError && <p className="mt-2 text-xs text-[#fb7185]">{askError}</p>}
        {askResult && (
          <div className="mt-4 rounded-lg border border-[#334155] bg-[#0f172a] p-4">
            <p className="text-sm font-medium text-[#f8fafc]">{askResult.answer}</p>
            <div className="mt-3 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={askResult.chart_data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="label" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.5rem",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="value" name={askResult.metric_label} fill="#38bdf8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Executive Conclusions */}
      <div className="rounded-xl border border-[#10b981]/40 bg-[#10b981]/10 p-5">
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-[#f8fafc]">
          <Lightbulb className="h-4 w-4 text-[#10b981]" />
          Executive conclusions
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {insights.conclusions.map((c, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[#334155] bg-[#0f172a]/80 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#10b981]">{c.title}</div>
                {c.is_significant && (
                  <span className="inline-flex items-center gap-1 rounded bg-[#10b981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#10b981]">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#e2e8f0]">{c.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Drivers & Trend + Forecast */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {insights.drivers.length > 0 && (
          <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-5">
            <h3 className="text-sm font-semibold text-[#f8fafc]">
              What drives {insights.target_column}?
            </h3>
            <p className="mb-4 text-xs text-[#94a3b8]">
              Influence % and statistical significance (p &lt; 0.05).
            </p>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={insights.drivers} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={110}
                    tick={{ fill: "#e2e8f0", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.5rem",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="importance_pct" name="Influence %" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {insights.drivers.map((d) => (
                <span
                  key={d.feature}
                  className="rounded-md border border-[#334155] bg-[#0f172a] px-2 py-1 font-mono text-[11px] text-[#e2e8f0]"
                >
                  {d.feature}: {d.p_value !== null && d.p_value !== undefined ? `p=${d.p_value}` : d.direction}
                </span>
              ))}
            </div>
          </div>
        )}

        {insights.trend.points.length >= 2 && (
          <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-5">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-[#f8fafc]">
              <TrendingUp className="h-4 w-4 text-[#38bdf8]" />
              Trend &amp; 3-period forecast ({insights.trend.column})
            </h3>
            <p className="mb-4 text-xs text-[#94a3b8]">
              Solid blue = actual history · Dashed green = 3-period projection
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={insights.trend.points}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="period" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#334155",
                      borderRadius: "0.5rem",
                      fontSize: "12px",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="Actual"
                    stroke="#38bdf8"
                    fill="#38bdf8"
                    fillOpacity={0.2}
                  />
                  <Line
                    type="monotone"
                    dataKey="forecast"
                    name="Forecast"
                    stroke="#10b981"
                    strokeDasharray="5 5"
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Pareto Concentration */}
      {insights.pareto.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {insights.pareto.map((p) => (
            <div key={p.column} className="rounded-xl border border-[#334155] bg-[#1e293b] p-5">
              <h4 className="text-sm font-semibold text-[#f8fafc]">
                Top groups in {p.column}
              </h4>
              <p className="mb-3 text-xs text-[#94a3b8]">
                Top 2 groups represent {p.top2_pct}% of the total.
              </p>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={p.breakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="category" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <YAxis tick={{ fill: "#94a3b8", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        borderColor: "#334155",
                        borderRadius: "0.5rem",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="value" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Unusual Records (Anomalies) */}
      {insights.anomalies.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#334155] bg-[#1e293b]">
          <div className="flex items-center gap-2 border-b border-[#334155] px-5 py-3.5">
            <AlertTriangle className="h-4 w-4 text-[#fbbf24]" />
            <div>
              <h3 className="text-sm font-semibold text-[#f8fafc]">Unusual records detected</h3>
              <p className="text-xs text-[#94a3b8]">
                Rows that look noticeably different from the rest of the dataset.
              </p>
            </div>
          </div>
          <div className="divide-y divide-[#334155]">
            {insights.anomalies.map((a) => (
              <div key={a.row_number} className="px-5 py-3 text-xs">
                <div className="font-semibold text-[#fbbf24]">
                  Row #{a.row_number}: {a.reason}
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#94a3b8]">
                  {Object.entries(a.preview)
                    .map(([k, v]) => `${k}=${v ?? "empty"}`)
                    .join("  |  ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
