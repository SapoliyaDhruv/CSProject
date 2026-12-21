"use client";

import { useState } from "react";
import { CheckCircle2, Plus, ShieldAlert, X } from "lucide-react";
import {
  validateDataset,
  type ColumnAudit,
  type OverviewMetrics,
  type ValidationResult,
  type ValidationRule,
} from "@/lib/api";

interface HealthDashboardProps {
  sessionId?: string;
  original: OverviewMetrics;
  current: OverviewMetrics;
  columnsAudit: ColumnAudit[];
}

const KIND_LABELS: Record<string, string> = {
  numeric: "Number",
  categorical: "Text / Category",
  datetime: "Date / Time",
  datetime_string: "Unformatted Date",
  currency_string: "Currency Text ($)",
  percent_string: "Percentage Text (%)",
  boolean: "Yes / No",
};

export default function HealthDashboard({
  sessionId,
  original,
  current,
  columnsAudit,
}: HealthDashboardProps) {
  const [selectedCol, setSelectedCol] = useState<ColumnAudit | null>(null);
  const [rules, setRules] = useState<ValidationRule[]>([]);
  const [newCol, setNewCol] = useState(columnsAudit[0]?.name || "");
  const [newType, setNewType] = useState<ValidationRule["rule_type"]>("not_null");
  const [minVal, setMinVal] = useState("");
  const [maxVal, setMaxVal] = useState("");
  const [patternVal, setPatternVal] = useState("");
  const [valResults, setValResults] = useState<ValidationResult[] | null>(null);
  const [valBusy, setValBusy] = useState(false);

  const scoreDelta = +(current.quality_score - original.quality_score).toFixed(1);
  const healthLabel =
    current.quality_score >= 85
      ? "Ready for analysis"
      : current.quality_score >= 60
      ? "Needs light cleaning"
      : "Needs attention";

  const scoreTone =
    current.quality_score >= 85
      ? "text-[#4ade80] bg-[#152e2b] border-[#2d8b8b]/50"
      : current.quality_score >= 60
      ? "text-[#fbbf24] bg-[#2e2515] border-[#fbbf24]/40"
      : "text-[#fb7185] bg-[#2e1722] border-[#fb7185]/40";

  const addRule = () => {
    if (!newCol) return;
    setRules((prev) => [
      ...prev,
      {
        column: newCol,
        rule_type: newType,
        min: minVal || undefined,
        max: maxVal || undefined,
        pattern: patternVal || undefined,
      },
    ]);
  };

  const runValidation = async () => {
    if (!sessionId || rules.length === 0) return;
    setValBusy(true);
    try {
      const res = await validateDataset(sessionId, rules);
      setValResults(res.results);
    } finally {
      setValBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className={`col-span-2 rounded-xl border p-4 lg:col-span-1 ${scoreTone}`}>
          <div className="text-xs font-medium opacity-90">Data Health Score</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-3xl font-bold">{current.quality_score}</span>
            <span className="text-xs opacity-75">/ 100</span>
            {scoreDelta !== 0 && (
              <span className="ml-auto rounded-md bg-black/25 px-2 py-0.5 font-mono text-xs font-semibold">
                {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}
              </span>
            )}
          </div>
          <div className="mt-1 text-xs font-medium">{healthLabel}</div>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-4">
          <div className="text-xs font-medium text-[#a8dadc]">Total rows</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#f1faee]">
            {current.rows.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-[#a8dadc]/75">
            {current.rows !== original.rows
              ? `Started with ${original.rows.toLocaleString()}`
              : "No rows removed"}
          </div>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-4">
          <div className="text-xs font-medium text-[#a8dadc]">Columns</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#f1faee]">
            {current.columns}
          </div>
          <div className="mt-1 text-xs text-[#a8dadc]/75">
            {current.numeric_count} numeric, {current.categorical_count} text
          </div>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-4">
          <div className="text-xs font-medium text-[#a8dadc]">Empty cells</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#f1faee]">
            {current.missing_pct}%
          </div>
          <div className="mt-1 text-xs text-[#a8dadc]/75">
            {current.total_missing} missing values
          </div>
        </div>

        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-4">
          <div className="text-xs font-medium text-[#a8dadc]">Duplicate rows</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-[#f1faee]">
            {current.duplicate_rows}
          </div>
          <div className="mt-1 text-xs text-[#a8dadc]/75">
            {current.duplicate_pct}% of dataset
          </div>
        </div>
      </div>

      {/* Column-by-Column Audit Table */}
      <div className="overflow-hidden rounded-xl border border-[#314159] bg-[#222d3f]">
        <div className="border-b border-[#314159] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#f1faee]">
            Column health check (click any row for deep profile)
          </h3>
          <p className="text-xs text-[#a8dadc]/80">
            Click a column to inspect skewness, kurtosis, percentiles, PII flags, and top values.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#314159] bg-[#151d29] text-[#a8dadc]">
              <tr>
                <th className="px-4 py-3 font-semibold">Column name</th>
                <th className="px-4 py-3 font-semibold">Detected type</th>
                <th className="px-4 py-3 font-semibold">Empty cells</th>
                <th className="px-4 py-3 font-semibold">Unique values</th>
                <th className="px-4 py-3 font-semibold">Range / Examples</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#314159]/70">
              {columnsAudit.map((col) => {
                const issues: string[] = [];
                if (col.missing_count > 0) issues.push(`${col.missing_pct}% empty`);
                if (col.has_whitespace_issues) issues.push("extra spaces");
                if (col.inferred_kind === "currency_string") issues.push("currency text");
                if (col.inferred_kind === "percent_string") issues.push("percent text");
                if (col.inferred_kind === "datetime_string") issues.push("unparsed date");
                if (col.is_constant) issues.push("same value everywhere");
                if ((col.outlier_count ?? 0) > 0) issues.push(`${col.outlier_count} extreme values`);
                if (col.pii_type) issues.push(`PII: ${col.pii_type}`);

                return (
                  <tr
                    key={col.name}
                    onClick={() => setSelectedCol(col)}
                    className="cursor-pointer hover:bg-[#1a2332]/90"
                  >
                    <td className="px-4 py-3 font-semibold text-[#f1faee] underline decoration-[#314159] underline-offset-2">
                      {col.name}
                    </td>
                    <td className="px-4 py-3 text-[#a8dadc]">
                      {KIND_LABELS[col.inferred_kind] ?? col.inferred_kind}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#f1faee]">
                      {col.missing_count} ({col.missing_pct}%)
                    </td>
                    <td className="px-4 py-3 font-mono text-[#f1faee]">{col.unique_count}</td>
                    <td className="px-4 py-3 font-mono text-[#a8dadc]/80">
                      {col.mean !== undefined
                        ? `avg ${col.mean} (${col.min} to ${col.max})`
                        : col.sample_values.filter(Boolean).slice(0, 2).join(", ")}
                    </td>
                    <td className="px-4 py-3">
                      {issues.length === 0 ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#4ade80]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Clean
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {issues.map((iss) => (
                            <span
                              key={iss}
                              className="rounded-md bg-[#fbbf24]/15 px-2 py-0.5 text-[11px] font-medium text-[#fbbf24]"
                            >
                              {iss}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Per-Column Deep Profile Modal / Card */}
      {selectedCol && (
        <div className="rounded-xl border border-[#2d8b8b] bg-[#222d3f] p-5">
          <div className="mb-3 flex items-center justify-between border-b border-[#314159] pb-3">
            <div>
              <h4 className="text-base font-bold text-[#f1faee]">
                Deep profile: {selectedCol.name}
              </h4>
              <p className="text-xs text-[#a8dadc]">
                Type: {selectedCol.dtype} ({KIND_LABELS[selectedCol.inferred_kind] ?? selectedCol.inferred_kind})
                {selectedCol.pii_type ? ` · PII detected: ${selectedCol.pii_type}` : ""}
              </p>
            </div>
            <button
              onClick={() => setSelectedCol(null)}
              className="rounded-lg p-1 text-[#a8dadc] hover:bg-[#151d29]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {selectedCol.mean !== undefined && (
              <div className="space-y-1.5 rounded-lg border border-[#314159] bg-[#151d29] p-3.5 font-mono text-xs">
                <div className="font-sans font-semibold text-[#a8dadc]">Numeric Distribution</div>
                <div>Min: {selectedCol.min} · Q1 (25%): {selectedCol.q1}</div>
                <div>Median (50%): {selectedCol.median} · Q3 (75%): {selectedCol.q3}</div>
                <div>Max: {selectedCol.max} · Mean: {selectedCol.mean} · Std: {selectedCol.std}</div>
                <div>Skewness: {selectedCol.skewness} · Kurtosis: {selectedCol.kurtosis}</div>
              </div>
            )}
            <div className="space-y-1.5 rounded-lg border border-[#314159] bg-[#151d29] p-3.5 text-xs">
              <div className="font-semibold text-[#a8dadc]">Top Frequent Values</div>
              {(selectedCol.top_values ?? []).map((tv) => (
                <div key={tv.value} className="flex justify-between font-mono text-[#f1faee]">
                  <span className="truncate pr-2">{tv.value}</span>
                  <span className="text-[#a8dadc]">{tv.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Data Validation Rules Engine */}
      {sessionId && (
        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#a8dadc]" />
            <div>
              <h3 className="text-sm font-semibold text-[#f1faee]">Data validation rules</h3>
              <p className="text-xs text-[#a8dadc]/80">
                Define quality rules (like &quot;must not be empty&quot; or &quot;between 0 and 120&quot;) and check for violations.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={newCol}
              onChange={(e) => setNewCol(e.target.value)}
              className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-xs text-[#f1faee]"
            >
              {columnsAudit.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as ValidationRule["rule_type"])}
              className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-xs text-[#f1faee]"
            >
              <option value="not_null">Must not be empty</option>
              <option value="unique">Must be unique</option>
              <option value="range">Number between min &amp; max</option>
              <option value="regex">Matches pattern (regex)</option>
            </select>
            {newType === "range" && (
              <>
                <input
                  type="number"
                  value={minVal}
                  onChange={(e) => setMinVal(e.target.value)}
                  placeholder="Min"
                  className="w-20 rounded-lg border border-[#314159] bg-[#151d29] px-2 py-1.5 text-xs text-[#f1faee]"
                />
                <input
                  type="number"
                  value={maxVal}
                  onChange={(e) => setMaxVal(e.target.value)}
                  placeholder="Max"
                  className="w-20 rounded-lg border border-[#314159] bg-[#151d29] px-2 py-1.5 text-xs text-[#f1faee]"
                />
              </>
            )}
            {newType === "regex" && (
              <input
                type="text"
                value={patternVal}
                onChange={(e) => setPatternVal(e.target.value)}
                placeholder="^[^@]+@[^@]+\.[^@]+$"
                className="w-44 rounded-lg border border-[#314159] bg-[#151d29] px-2 py-1.5 font-mono text-xs text-[#f1faee]"
              />
            )}
            <button
              onClick={addRule}
              className="inline-flex items-center gap-1 rounded-lg border border-[#314159] bg-[#151d29] px-3 py-1.5 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]"
            >
              <Plus className="h-3.5 w-3.5" /> Add rule
            </button>
            {rules.length > 0 && (
              <button
                disabled={valBusy}
                onClick={runValidation}
                className="rounded-lg bg-[#2d8b8b] px-4 py-1.5 text-xs font-semibold text-[#f1faee] hover:bg-[#36a3a3]"
              >
                {valBusy ? "Checking..." : `Run ${rules.length} check(s)`}
              </button>
            )}
          </div>

          {valResults && (
            <div className="mt-4 space-y-2">
              {valResults.map((r, i) => (
                <div
                  key={i}
                  className={`flex items-center justify-between rounded-lg border px-3.5 py-2 text-xs ${
                    r.passed
                      ? "border-[#4ade80]/30 bg-[#152e2b] text-[#4ade80]"
                      : "border-[#fb7185]/30 bg-[#2e1722] text-[#fecdd3]"
                  }`}
                >
                  <span>{r.description || r.message}</span>
                  <span className="font-mono">
                    {r.passed
                      ? "PASS"
                      : `FAIL (${r.violations} violations, rows: ${r.failing_rows.join(", ")})`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
