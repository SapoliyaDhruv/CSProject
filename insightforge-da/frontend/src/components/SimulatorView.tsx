"use client";

import { useEffect, useRef, useState } from "react";
import { Sliders, Target, Upload } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { GoalSeekResult, SimulatorSchema, WhatIfResult } from "@/lib/api";

interface SimulatorViewProps {
  schema: SimulatorSchema | null;
  result: WhatIfResult | null;
  busy: boolean;
  onSimulate: (target: string, inputs: Record<string, string | number>) => void;
  onGoalSeek: (
    target: string,
    inputs: Record<string, string | number>,
    desired: number
  ) => Promise<GoalSeekResult>;
  onBatchPredict: (target: string, file: File) => Promise<void>;
}

export default function SimulatorView({
  schema,
  result,
  busy,
  onSimulate,
  onGoalSeek,
  onBatchPredict,
}: SimulatorViewProps) {
  const batchRef = useRef<HTMLInputElement>(null);
  const [inputs, setInputs] = useState<Record<string, string | number>>({});
  const [scenarioA, setScenarioA] = useState<WhatIfResult | null>(null);
  const [scenarioB, setScenarioB] = useState<WhatIfResult | null>(null);
  const [desiredTarget, setDesiredTarget] = useState("");
  const [goalResult, setGoalResult] = useState<GoalSeekResult | null>(null);
  const [goalBusy, setGoalBusy] = useState(false);

  useEffect(() => {
    if (!schema) return;
    const defaults: Record<string, string | number> = {};
    for (const f of schema.features) {
      defaults[f.name] = f.default;
    }
    setInputs(defaults);
    setScenarioA(null);
    setScenarioB(null);
    setGoalResult(null);
    setDesiredTarget(String(schema.baseline_avg));
  }, [schema]);

  if (!schema) {
    return (
      <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-6 text-sm text-[#94a3b8]">
        No numeric target column available for What-If simulation.
      </div>
    );
  }

  const handleGoalSeek = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(desiredTarget);
    if (Number.isNaN(num)) return;
    setGoalBusy(true);
    try {
      const res = await onGoalSeek(schema.target_column, inputs, num);
      setGoalResult(res);
    } finally {
      setGoalBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Controls */}
        <div className="space-y-4 rounded-xl border border-[#334155] bg-[#1e293b] p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#334155] pb-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-[#f8fafc]">
                <Sliders className="h-4 w-4 text-[#10b981]" />
                What-If Simulator for {schema.target_column}
              </h3>
              <p className="text-xs text-[#94a3b8]">
                Powered by your best benchmarked model. Adjust inputs to predict {schema.target_column}.
              </p>
            </div>
            <button
              disabled={busy}
              onClick={() => onSimulate(schema.target_column, inputs)}
              className="rounded-lg bg-[#10b981] px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#34d399] disabled:opacity-50"
            >
              {busy ? "Predicting..." : "Run simulation"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {schema.features.map((f) => (
              <div key={f.name} className="rounded-lg border border-[#334155] bg-[#0f172a] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#e2e8f0]">{f.name}</span>
                  <span className="font-mono text-[#10b981]">
                    {inputs[f.name] ?? f.default}
                  </span>
                </div>
                {f.kind === "numeric" ? (
                  <input
                    type="range"
                    min={f.min}
                    max={f.max}
                    step={((f.max ?? 100) - (f.min ?? 0)) / 50 || 1}
                    value={Number(inputs[f.name] ?? f.default)}
                    onChange={(e) =>
                      setInputs((prev) => ({ ...prev, [f.name]: Number(e.target.value) }))
                    }
                    className="w-full accent-[#10b981]"
                  />
                ) : (
                  <select
                    value={String(inputs[f.name] ?? f.default)}
                    onChange={(e) =>
                      setInputs((prev) => ({ ...prev, [f.name]: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#334155] bg-[#1e293b] px-2.5 py-1.5 text-xs text-[#f8fafc]"
                  >
                    {(f.options ?? []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Predicted Result + Interval + Waterfall */}
        <div className="flex flex-col justify-between rounded-xl border border-[#10b981]/40 bg-[#1e293b] p-5">
          <div>
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-[#94a3b8]">
              <span>Predicted {schema.target_column}</span>
              {result?.model_used && (
                <span className="rounded bg-[#0f172a] px-2 py-0.5 text-[10px] text-[#10b981]">
                  {result.model_used}
                </span>
              )}
            </div>

            {result ? (
              <div className="mt-4 space-y-4">
                <div>
                  <div className="font-mono text-4xl font-bold text-[#10b981]">
                    {result.prediction}
                    {result.unit && <span className="ml-1 text-base">{result.unit}</span>}
                  </div>
                  {result.lower_bound !== undefined && result.upper_bound !== undefined && (
                    <div className="mt-1 font-mono text-xs text-[#94a3b8]">
                      Likely range: {result.lower_bound} to {result.upper_bound}
                      {result.is_probability ? "%" : ""}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-[#334155] bg-[#0f172a] p-3.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#94a3b8]">Dataset average:</span>
                    <span className="font-mono text-[#f8fafc]">
                      {result.baseline_avg}
                      {result.is_probability ? "%" : ""}
                    </span>
                  </div>
                  <div className="mt-2 flex justify-between">
                    <span className="text-[#94a3b8]">Difference:</span>
                    <span
                      className={`font-mono font-semibold ${
                        result.diff >= 0 ? "text-[#10b981]" : "text-[#fb7185]"
                      }`}
                    >
                      {result.diff >= 0 ? `+${result.diff}` : result.diff} (
                      {result.diff_pct >= 0 ? `+${result.diff_pct}%` : `${result.diff_pct}%`})
                    </span>
                  </div>
                </div>

                {result.explanations && result.explanations.length > 0 && (
                  <div className="rounded-lg border border-[#334155] bg-[#0f172a] p-3.5 text-xs">
                    <div className="mb-2 font-semibold text-[#f8fafc]">
                      Feature impact waterfall
                    </div>
                    <div className="h-36 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={result.explanations} layout="vertical">
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                          <XAxis type="number" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                          <YAxis
                            type="category"
                            dataKey="feature"
                            width={85}
                            tick={{ fill: "#e2e8f0", fontSize: 10 }}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#0f172a",
                              borderColor: "#334155",
                              borderRadius: "0.5rem",
                              fontSize: "11px",
                            }}
                          />
                          <Bar dataKey="impact" name="Impact">
                            {result.explanations.map((entry, index) => (
                              <Cell
                                key={index}
                                fill={entry.impact >= 0 ? "#10b981" : "#fb7185"}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setScenarioA(result)}
                    className="flex-1 rounded-lg border border-[#334155] bg-[#0f172a] px-3 py-1.5 text-xs font-semibold text-[#38bdf8] hover:border-[#38bdf8]"
                  >
                    Save Scenario A
                  </button>
                  <button
                    type="button"
                    onClick={() => setScenarioB(result)}
                    className="flex-1 rounded-lg border border-[#334155] bg-[#0f172a] px-3 py-1.5 text-xs font-semibold text-[#f59e0b] hover:border-[#f59e0b]"
                  >
                    Save Scenario B
                  </button>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-[#94a3b8]">
                Adjust the sliders on the left and click <strong>Run simulation</strong> to see the predicted range and waterfall impact.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Counterfactual Goal-Seek + Batch Prediction */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <form
          onSubmit={handleGoalSeek}
          className="rounded-xl border border-[#334155] bg-[#1e293b] p-5"
        >
          <h4 className="flex items-center gap-2 text-sm font-bold text-[#f8fafc]">
            <Target className="h-4 w-4 text-[#38bdf8]" />
            Goal-Seek (Counterfactual)
          </h4>
          <p className="mt-1 text-xs text-[#94a3b8]">
            Enter your desired {schema.target_column} and see the smallest change needed to reach it.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="number"
              step="any"
              value={desiredTarget}
              onChange={(e) => setDesiredTarget(e.target.value)}
              className="flex-1 rounded-lg border border-[#334155] bg-[#0f172a] px-3 py-2 font-mono text-xs text-[#f8fafc]"
            />
            <button
              type="submit"
              disabled={goalBusy}
              className="rounded-lg bg-[#38bdf8] px-4 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#7dd3fc] disabled:opacity-50"
            >
              {goalBusy ? "Finding..." : "Find changes"}
            </button>
          </div>
          {goalResult && (
            <div className="mt-3 rounded-lg border border-[#334155] bg-[#0f172a] p-3 text-xs">
              <div className="text-[#94a3b8]">
                Closest achievable:{" "}
                <strong className="font-mono text-[#10b981]">
                  {goalResult.achieved_prediction}
                </strong>
              </div>
              {goalResult.changes.map((c) => (
                <div key={c.feature} className="mt-1 font-mono text-[#e2e8f0]">
                  Change <strong>{c.feature}</strong>: {c.from} → {c.to}
                </div>
              ))}
            </div>
          )}
        </form>

        <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-5">
          <h4 className="flex items-center gap-2 text-sm font-bold text-[#f8fafc]">
            <Upload className="h-4 w-4 text-[#10b981]" />
            Batch score a CSV file
          </h4>
          <p className="mt-1 text-xs text-[#94a3b8]">
            Upload a new CSV of rows and download it with a predicted {schema.target_column} column added.
          </p>
          <input
            ref={batchRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onBatchPredict(schema.target_column, f);
            }}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => batchRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#10b981]/50 bg-[#0f172a] px-4 py-2 text-xs font-semibold text-[#10b981] hover:bg-[#10b981] hover:text-[#0f172a]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload CSV &amp; download predictions
          </button>
        </div>
      </div>

      {/* Scenario A vs Scenario B Comparison */}
      {(scenarioA || scenarioB) && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#38bdf8]/40 bg-[#1e293b] p-4">
            <div className="text-xs font-bold text-[#38bdf8]">Scenario A</div>
            {scenarioA ? (
              <div className="mt-2 font-mono text-2xl font-bold text-[#f8fafc]">
                {scenarioA.prediction}{scenarioA.unit}
                <span className="ml-2 text-xs text-[#94a3b8]">
                  ({scenarioA.diff_pct >= 0 ? `+${scenarioA.diff_pct}%` : `${scenarioA.diff_pct}%`} vs avg)
                </span>
              </div>
            ) : (
              <div className="mt-2 text-xs text-[#94a3b8]">Not saved yet.</div>
            )}
          </div>
          <div className="rounded-xl border border-[#f59e0b]/40 bg-[#1e293b] p-4">
            <div className="text-xs font-bold text-[#f59e0b]">Scenario B</div>
            {scenarioB ? (
              <div className="mt-2 font-mono text-2xl font-bold text-[#f8fafc]">
                {scenarioB.prediction}{scenarioB.unit}
                <span className="ml-2 text-xs text-[#94a3b8]">
                  ({scenarioB.diff_pct >= 0 ? `+${scenarioB.diff_pct}%` : `${scenarioB.diff_pct}%`} vs avg)
                </span>
              </div>
            ) : (
              <div className="mt-2 text-xs text-[#94a3b8]">Not saved yet.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
