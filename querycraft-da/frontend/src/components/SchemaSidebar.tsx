"use client";

import { useRef, useState } from "react";
import { BarChart2, Database, HelpCircle, Link2, Plus, Table2, X } from "lucide-react";
import {
  fetchTableProfile,
  type TableProfile,
  type TableRelationship,
  type TableSchema,
} from "@/lib/api";

interface SchemaSidebarProps {
  sessionId: string;
  tables: TableSchema[];
  relationships: TableRelationship[];
  onPreviewTable: (tableName: string) => void;
  onAddTable: (file: File) => void;
}

export default function SchemaSidebar({
  sessionId,
  tables,
  relationships,
  onPreviewTable,
  onAddTable,
}: SchemaSidebarProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<TableProfile | null>(null);
  const [loadingProf, setLoadingProf] = useState(false);

  const openProfile = async (tname: string) => {
    setLoadingProf(true);
    try {
      const p = await fetchTableProfile(sessionId, tname);
      setProfile(p);
    } finally {
      setLoadingProf(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#272a36] bg-[#181b24] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-[#f3f4f6]">
            <Database className="h-4 w-4 text-[#f59e0b]" />
            Database tables
          </div>
          <button
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-md border border-[#272a36] bg-[#11131a] px-2 py-1 text-[11px] font-medium text-[#f59e0b] hover:border-[#f59e0b]"
          >
            <Plus className="h-3 w-3" /> Add table
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onAddTable(f);
            }}
          />
        </div>

        <div className="space-y-3">
          {tables.map((t) => (
            <div key={t.name} className="rounded-lg border border-[#272a36] bg-[#11131a] p-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => onPreviewTable(t.name)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#38bdf8] hover:underline"
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {t.name}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    disabled={loadingProf}
                    onClick={() => openProfile(t.name)}
                    title="Profile table columns"
                    className="inline-flex items-center gap-1 rounded border border-[#272a36] bg-[#181b24] px-1.5 py-0.5 text-[10px] font-medium text-[#f59e0b] hover:border-[#f59e0b]"
                  >
                    <BarChart2 className="h-3 w-3" /> Profile
                  </button>
                  <span className="font-mono text-[11px] text-[#9ca3af]">{t.rows}r</span>
                </div>
              </div>
              <div className="mt-2 space-y-1 border-t border-[#272a36] pt-2">
                {t.columns.map((c) => (
                  <div key={c.name} className="flex justify-between font-mono text-[11px]">
                    <span className="text-[#e5e7eb]">{c.name}</span>
                    <span className="text-[#6b7280]">{c.type}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {relationships.length > 0 && (
          <div className="mt-4 border-t border-[#272a36] pt-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#9ca3af]">
              <Link2 className="h-3.5 w-3.5 text-[#f59e0b]" />
              Detected join keys
            </div>
            <div className="space-y-1 font-mono text-[11px] text-[#d1d5db]">
              {relationships.map((r, i) => (
                <div key={i}>
                  {r.from_table}.{r.column} = {r.to_table}.{r.column}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Data Profiling Panel */}
      {profile && (
        <div className="rounded-xl border border-[#38bdf8]/40 bg-[#181b24] p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[#272a36] pb-2">
            <div>
              <div className="font-mono text-xs font-bold text-[#38bdf8]">
                Profile: {profile.table}
              </div>
              <div className="text-[11px] text-[#9ca3af]">{profile.rows} total rows</div>
            </div>
            <button
              onClick={() => setProfile(null)}
              className="rounded p-1 text-[#9ca3af] hover:bg-[#11131a]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {profile.columns.map((c) => (
              <div key={c.name} className="rounded-lg border border-[#272a36] bg-[#11131a] p-2.5 text-[11px]">
                <div className="flex justify-between font-mono font-semibold text-[#f3f4f6]">
                  <span>{c.name}</span>
                  <span className="text-[#9ca3af]">{c.distinct_count} unique</span>
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#9ca3af]">
                  nulls: {c.null_count} · min: {c.min ?? "-"} · max: {c.max ?? "-"}
                </div>
                {c.top_values.length > 0 && (
                  <div className="mt-1 text-[10px] text-[#d1d5db]">
                    Top: {c.top_values.map((tv) => `${tv.value} (${tv.count})`).join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[#f59e0b]/30 bg-[#181b24] p-4">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold text-[#f3f4f6]">
          <HelpCircle className="h-4 w-4 text-[#f59e0b]" />
          Quick guide
        </div>
        <ol className="space-y-1.5 text-xs leading-relaxed text-[#9ca3af]">
          <li>
            <strong className="text-[#f3f4f6]">1. Ask in English:</strong> Type a question like{" "}
            <em>&quot;top 3 regions by total revenue&quot;</em> to auto-write SQL.
          </li>
          <li>
            <strong className="text-[#f3f4f6]">2. Edit &amp; Explain:</strong> Tweak SQL or click{" "}
            <strong className="text-[#f3f4f6]">Explain SQL</strong> to read it in plain English.
          </li>
          <li>
            <strong className="text-[#f3f4f6]">3. Profile &amp; Pin:</strong> Click{" "}
            <strong className="text-[#f3f4f6]">Profile</strong> on any table or pin charts to your dashboard.
          </li>
        </ol>
      </div>
    </div>
  );
}
