"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { OverviewMetrics, SessionData } from "@/lib/api";

interface VisualDiagnosticsProps {
  visuals: SessionData["profile"]["visuals"];
  original: OverviewMetrics;
  current: OverviewMetrics;
}

export default function VisualDiagnostics({
  visuals,
  original,
  current,
}: VisualDiagnosticsProps) {
  const {
    missing_by_column,
    missing_matrix,
    numeric_distributions,
    categorical_distributions,
    correlation_matrix,
    outlier_ranges = [],
    scatter_columns = [],
    scatter_sample = [],
    all_columns = [],
    chart_sample = [],
  } = visuals;

  const [xCol, setXCol] = useState(scatter_columns[0] || "");
  const [yCol, setYCol] = useState(scatter_columns[1] || scatter_columns[0] || "");
  const [customType, setCustomType] = useState<"bar" | "line" | "scatter">("bar");
  const [customX, setCustomX] = useState(all_columns[0] || "");
  const [customY, setCustomY] = useState(scatter_columns[0] || all_columns[1] || "");

  useEffect(() => {
    if (scatter_columns.length >= 2) {
      if (!scatter_columns.includes(xCol)) setXCol(scatter_columns[0]);
      if (!scatter_columns.includes(yCol)) setYCol(scatter_columns[1]);
    }
  }, [scatter_columns, xCol, yCol]);

  const beforeAfterData = [
    {
      metric: "Health Score",
      Before: original.quality_score,
      After: current.quality_score,
    },
    {
      metric: "Empty Cells (%)",
      Before: original.missing_pct,
      After: current.missing_pct,
    },
    {
      metric: "Duplicate Rows",
      Before: original.duplicate_rows,
      After: current.duplicate_rows,
    },
  ];

  const scatterData =
    xCol && yCol
      ? scatter_sample.map((row) => ({ x: row[xCol], y: row[yCol] }))
      : [];

  return (
    <div className="space-y-6">
      {/* 0. Custom Chart Builder + Missing-Value Matrix */}
      {all_columns.length >= 2 && chart_sample.length > 0 && (
        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#f1faee]">Custom chart builder</h3>
              <p className="text-xs text-[#a8dadc]/80">
                Choose chart type, X-axis, and Y-axis to build your own visual.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={customType}
                onChange={(e) => setCustomType(e.target.value as "bar" | "line" | "scatter")}
                className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-[#f1faee]"
              >
                <option value="bar">Bar Chart</option>
                <option value="line">Line Chart</option>
                <option value="scatter">Scatter Plot</option>
              </select>
              <select
                value={customX}
                onChange={(e) => setCustomX(e.target.value)}
                className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-[#f1faee]"
              >
                {all_columns.map((c) => (
                  <option key={c} value={c}>X: {c}</option>
                ))}
              </select>
              <select
                value={customY}
                onChange={(e) => setCustomY(e.target.value)}
                className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-[#f1faee]"
              >
                {all_columns.map((c) => (
                  <option key={c} value={c}>Y: {c}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {customType === "bar" ? (
                <BarChart data={chart_sample.slice(0, 25)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                  <XAxis dataKey={customX} tick={{ fill: "#a8dadc", fontSize: 10 }} />
                  <YAxis tick={{ fill: "#a8dadc", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#151d29", borderColor: "#314159", fontSize: "12px" }} />
                  <Bar dataKey={customY} fill="#2d8b8b" radius={[4, 4, 0, 0]} />
                </BarChart>
              ) : customType === "line" ? (
                <LineChart data={chart_sample.slice(0, 40)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                  <XAxis dataKey={customX} tick={{ fill: "#a8dadc", fontSize: 10 }} />
                  <YAxis tick={{ fill: "#a8dadc", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#151d29", borderColor: "#314159", fontSize: "12px" }} />
                  <Line type="monotone" dataKey={customY} stroke="#a8dadc" strokeWidth={2} />
                </LineChart>
              ) : (
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                  <XAxis type="number" dataKey={customX} tick={{ fill: "#a8dadc", fontSize: 11 }} />
                  <YAxis type="number" dataKey={customY} tick={{ fill: "#a8dadc", fontSize: 11 }} />
                  <Tooltip contentStyle={{ backgroundColor: "#151d29", borderColor: "#314159", fontSize: "12px" }} />
                  <Scatter data={chart_sample} fill="#2d8b8b" />
                </ScatterChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {missing_matrix && missing_matrix.rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <h3 className="text-sm font-semibold text-[#f1faee]">Missing-value pattern matrix</h3>
          <p className="mb-3 text-xs text-[#a8dadc]/80">
            First 25 rows: teal = present, amber = empty cell.
          </p>
          <div className="overflow-x-auto">
            <div className="inline-grid gap-1" style={{ gridTemplateColumns: `repeat(${missing_matrix.columns.length}, minmax(64px, 1fr))` }}>
              {missing_matrix.columns.map((c) => (
                <div key={c} className="truncate text-center text-[10px] font-semibold text-[#a8dadc]">
                  {c}
                </div>
              ))}
              {missing_matrix.rows.flatMap((row, rIdx) =>
                row.map((isMiss, cIdx) => (
                  <div
                    key={`${rIdx}-${cIdx}`}
                    className={`h-2.5 rounded-sm ${isMiss ? "bg-[#fbbf24]" : "bg-[#2d8b8b]/45"}`}
                    title={`Row ${rIdx + 1}, ${missing_matrix.columns[cIdx]}: ${isMiss ? "Empty" : "Present"}`}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* 1. Before vs. After Comparison Chart */}
      <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
        <h3 className="text-sm font-semibold text-[#f1faee]">
          Before vs. After cleaning comparison
        </h3>
        <p className="mb-4 text-xs text-[#a8dadc]/80">
          See how cleaning improved your Data Health Score and reduced empty cells and duplicates.
        </p>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={beforeAfterData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
              <XAxis dataKey="metric" tick={{ fill: "#a8dadc", fontSize: 11 }} />
              <YAxis tick={{ fill: "#a8dadc", fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#151d29",
                  borderColor: "#314159",
                  borderRadius: "0.5rem",
                  color: "#f1faee",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", color: "#a8dadc" }} />
              <Bar dataKey="Before" fill="#fbbf24" radius={[4, 4, 0, 0]} />
              <Bar dataKey="After" fill="#2d8b8b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 2. Interactive Scatter Plot */}
      {scatter_columns.length >= 2 && scatterData.length > 0 && (
        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#f1faee]">
                Relationship scatter plot
              </h3>
              <p className="text-xs text-[#a8dadc]/80">
                Pick any two numeric columns to spot trends, clusters, or unusual spikes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="text-[#a8dadc]">X:</label>
              <select
                value={xCol}
                onChange={(e) => setXCol(e.target.value)}
                className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-[#f1faee]"
              >
                {scatter_columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <label className="ml-1 text-[#a8dadc]">Y:</label>
              <select
                value={yCol}
                onChange={(e) => setYCol(e.target.value)}
                className="rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-[#f1faee]"
              >
                {scatter_columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                <XAxis
                  type="number"
                  dataKey="x"
                  name={xCol}
                  tick={{ fill: "#a8dadc", fontSize: 11 }}
                />
                <YAxis
                  type="number"
                  dataKey="y"
                  name={yCol}
                  tick={{ fill: "#a8dadc", fontSize: 11 }}
                />
                <ZAxis range={[45, 45]} />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  contentStyle={{
                    backgroundColor: "#151d29",
                    borderColor: "#314159",
                    borderRadius: "0.5rem",
                    color: "#f1faee",
                    fontSize: "12px",
                  }}
                />
                <Scatter name={`${xCol} vs ${yCol}`} data={scatterData} fill="#a8dadc" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* 3. Outlier & Range Summary Chart */}
      {outlier_ranges.length > 0 && (
        <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <h3 className="text-sm font-semibold text-[#f1faee]">
            Numeric range &amp; extreme values (outliers)
          </h3>
          <p className="mb-4 text-xs text-[#a8dadc]/80">
            Shows the full range (min to max) and middle 50% (normal range) for each numeric column.
          </p>
          <div className="space-y-4">
            {outlier_ranges.map((r) => {
              const span = Math.max(r.max - r.min, 1e-9);
              const q1Pct = ((r.q1 - r.min) / span) * 100;
              const q3Pct = ((r.q3 - r.min) / span) * 100;
              const medPct = ((r.median - r.min) / span) * 100;
              return (
                <div key={r.column} className="rounded-lg border border-[#314159] bg-[#151d29] p-3.5">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#f1faee]">{r.column}</span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-medium ${
                        r.outlier_count > 0
                          ? "bg-[#fbbf24]/15 text-[#fbbf24]"
                          : "bg-[#4ade80]/15 text-[#4ade80]"
                      }`}
                    >
                      {r.outlier_count > 0
                        ? `${r.outlier_count} extreme value(s)`
                        : "Within normal range"}
                    </span>
                  </div>
                  <div className="relative h-4 w-full rounded-full bg-[#222d3f]">
                    <div
                      style={{ left: `${q1Pct}%`, width: `${Math.max(q3Pct - q1Pct, 2)}%` }}
                      className="absolute top-0 h-4 rounded-full bg-[#2d8b8b]/70"
                      title={`Normal middle 50%: ${r.q1} to ${r.q3}`}
                    />
                    <div
                      style={{ left: `${medPct}%` }}
                      className="absolute top-0 h-4 w-0.5 bg-[#f1faee]"
                      title={`Middle value (median): ${r.median}`}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#a8dadc]/80">
                    <span>min: {r.min}</span>
                    <span>median: {r.median}</span>
                    <span>max: {r.max}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Missing Values Chart */}
      <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
        <h3 className="text-sm font-semibold text-[#f1faee]">Empty cells by column</h3>
        <p className="mb-4 text-xs text-[#a8dadc]/80">
          {missing_by_column.length === 0
            ? "Great — there are zero empty cells in your dataset."
            : "Columns that currently have missing values."}
        </p>
        {missing_by_column.length > 0 && (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={missing_by_column}>
                <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                <XAxis dataKey="column" tick={{ fill: "#a8dadc", fontSize: 11 }} />
                <YAxis tick={{ fill: "#a8dadc", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151d29",
                    borderColor: "#314159",
                    borderRadius: "0.5rem",
                    color: "#f1faee",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="missing_count" name="Empty cells" fill="#fbbf24" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 5. Numeric Distributions */}
      {numeric_distributions.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {numeric_distributions.map((dist) => (
            <div key={dist.column} className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
              <h4 className="mb-3 text-sm font-semibold text-[#f1faee]">
                Distribution of {dist.column}
              </h4>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dist.bins}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                    <XAxis dataKey="range" tick={{ fill: "#a8dadc", fontSize: 10 }} />
                    <YAxis tick={{ fill: "#a8dadc", fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151d29",
                        borderColor: "#314159",
                        borderRadius: "0.5rem",
                        color: "#f1faee",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" name="Rows" fill="#2d8b8b" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 6. Categorical Top Values */}
      {categorical_distributions.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {categorical_distributions.map((cat) => (
            <div key={cat.column} className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
              <h4 className="mb-3 text-sm font-semibold text-[#f1faee]">
                Most common values in {cat.column}
              </h4>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cat.top_values} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#314159" />
                    <XAxis type="number" tick={{ fill: "#a8dadc", fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="value"
                      width={110}
                      tick={{ fill: "#a8dadc", fontSize: 11 }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#151d29",
                        borderColor: "#314159",
                        borderRadius: "0.5rem",
                        color: "#f1faee",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="count" name="Count" fill="#a8dadc" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 7. Correlation Matrix */}
      {correlation_matrix.columns.length >= 2 && (
        <div className="overflow-hidden rounded-xl border border-[#314159] bg-[#222d3f] p-5">
          <h3 className="mb-1 text-sm font-semibold text-[#f1faee]">Numeric correlation table</h3>
          <p className="mb-3 text-xs text-[#a8dadc]/80">
            Shows how strongly numeric columns move together (+1.00 = move together, -1.00 = opposite).
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-center text-xs">
              <thead>
                <tr>
                  <th className="p-2 text-left text-[#a8dadc]">Column</th>
                  {correlation_matrix.columns.map((c) => (
                    <th key={c} className="p-2 font-semibold text-[#f1faee]">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {correlation_matrix.columns.map((rowCol, i) => (
                  <tr key={rowCol}>
                    <td className="p-2 text-left font-semibold text-[#f1faee]">{rowCol}</td>
                    {correlation_matrix.matrix[i].map((val, j) => {
                      const intensity = Math.min(Math.abs(val), 1);
                      const bg =
                        val >= 0
                          ? `rgba(45, 139, 139, ${intensity * 0.65})`
                          : `rgba(251, 113, 133, ${intensity * 0.55})`;
                      return (
                        <td
                          key={j}
                          style={{ backgroundColor: bg }}
                          className="border border-[#314159] p-2 font-mono text-[#f1faee]"
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
