"use client";

import { CheckCircle2 } from "lucide-react";
import type { ColumnAudit, OverviewMetrics } from "@/lib/api";

interface HealthDashboardProps {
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
  original,
  current,
  columnsAudit,
}: HealthDashboardProps) {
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
          <h3 className="text-sm font-semibold text-[#f1faee]">Column health check</h3>
          <p className="text-xs text-[#a8dadc]/80">
            Each column’s detected type, empty cell count, and issues found.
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

                return (
                  <tr key={col.name} className="hover:bg-[#1a2332]/70">
                    <td className="px-4 py-3 font-semibold text-[#f1faee]">{col.name}</td>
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
    </div>
  );
}
