"use client";

import { useRef } from "react";
import { Database, HelpCircle, Link2, Plus, Table2 } from "lucide-react";
import type { TableRelationship, TableSchema } from "@/lib/api";

interface SchemaSidebarProps {
  tables: TableSchema[];
  relationships: TableRelationship[];
  onPreviewTable: (tableName: string) => void;
  onAddTable: (file: File) => void;
}

export default function SchemaSidebar({
  tables,
  relationships,
  onPreviewTable,
  onAddTable,
}: SchemaSidebarProps) {
  const fileRef = useRef<HTMLInputElement>(null);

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
              <div className="flex items-center justify-between">
                <button
                  onClick={() => onPreviewTable(t.name)}
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#38bdf8] hover:underline"
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {t.name}
                </button>
                <span className="font-mono text-[11px] text-[#9ca3af]">{t.rows} rows</span>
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
            <strong className="text-[#f3f4f6]">2. Edit &amp; Run:</strong> Tweak the SQL query or click a 1-click template.
          </li>
          <li>
            <strong className="text-[#f3f4f6]">3. Chart &amp; Pin:</strong> Switch between Table and Chart, or pin results to your dashboard.
          </li>
        </ol>
      </div>
    </div>
  );
}
