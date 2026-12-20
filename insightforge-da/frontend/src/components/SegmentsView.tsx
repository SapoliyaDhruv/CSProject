"use client";

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import type { SegmentsData } from "@/lib/api";

interface SegmentsViewProps {
  segments: SegmentsData;
  busy: boolean;
  onChangeK: (k: number) => void;
}

const SEG_COLORS = ["#10b981", "#38bdf8", "#f59e0b", "#a78bfa", "#fb7185", "#2dd4bf"];

export default function SegmentsView({ segments, busy, onChangeK }: SegmentsViewProps) {
  if (segments.message) {
    return (
      <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-6 text-sm text-[#94a3b8]">
        {segments.message}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#334155] bg-[#1e293b] px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-[#f8fafc]">Hidden group discovery</h3>
          <p className="text-xs text-[#94a3b8]">
            {segments.optimal_k
              ? `Best separation found at ${segments.optimal_k} groups (via Silhouette Score).`
              : "Automatically groups similar rows together."}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#94a3b8]">Number of groups:</span>
          {[2, 3, 4, 5].map((k) => {
            const isBest = segments.optimal_k === k;
            return (
              <button
                key={k}
                disabled={busy}
                onClick={() => onChangeK(k)}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  segments.n_clusters === k
                    ? "bg-[#10b981] text-[#0f172a]"
                    : "border border-[#334155] bg-[#0f172a] text-[#e2e8f0] hover:border-[#10b981]"
                }`}
              >
                {k}
                {isBest ? " ★" : ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Segment Profile Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {segments.profiles.map((prof, idx) => {
          const color = SEG_COLORS[idx % SEG_COLORS.length];
          return (
            <div
              key={prof.segment}
              style={{ borderTopColor: color, borderTopWidth: "3px" }}
              className="rounded-xl border border-[#334155] bg-[#1e293b] p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color }}>
                  Group {prof.segment}
                </span>
                <span className="font-mono text-xs text-[#94a3b8]">
                  {prof.count} rows ({prof.pct}%)
                </span>
              </div>
              <div className="mt-1.5 text-sm font-semibold text-[#f8fafc]">{prof.label}</div>
              <div className="mt-3 space-y-1 border-t border-[#334155] pt-3 text-xs">
                {Object.entries(prof.averages)
                  .slice(0, 5)
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between">
                      <span className="text-[#94a3b8]">{k}</span>
                      <span className="font-mono text-[#f8fafc]">{v}</span>
                    </div>
                  ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* 2D PCA Cluster Plot */}
      <div className="rounded-xl border border-[#334155] bg-[#1e293b] p-5">
        <h3 className="text-sm font-semibold text-[#f8fafc]">Visual map of groups</h3>
        <p className="mb-4 text-xs text-[#94a3b8]">
          Each dot is one row in your dataset, colored by the group it belongs to.
        </p>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis type="number" dataKey="x" name="Dimension 1" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <YAxis type="number" dataKey="y" name="Dimension 2" tick={{ fill: "#94a3b8", fontSize: 11 }} />
              <ZAxis range={[60, 60]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "0.5rem",
                  fontSize: "12px",
                }}
              />
              {segments.profiles.map((prof, idx) => (
                <Scatter
                  key={prof.segment}
                  name={`Group ${prof.segment}`}
                  data={segments.points.filter((pt) => pt.segment === prof.segment)}
                  fill={SEG_COLORS[idx % SEG_COLORS.length]}
                />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
