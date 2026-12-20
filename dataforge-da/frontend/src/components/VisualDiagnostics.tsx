"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SessionData } from "@/lib/api";

interface VisualDiagnosticsProps {
  visuals: SessionData["profile"]["visuals"];
}

export default function VisualDiagnostics({ visuals }: VisualDiagnosticsProps) {
  const {
    missing_by_column,
    numeric_distributions,
    categorical_distributions,
    correlation_matrix,
  } = visuals;

  return (
    <div className="space-y-6">
      {/* Missing Values Chart */}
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

      {/* Numeric Distributions */}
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

      {/* Categorical Top Values */}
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

      {/* Correlation Matrix */}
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
