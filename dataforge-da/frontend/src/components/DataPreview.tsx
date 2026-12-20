"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PreviewData } from "@/lib/api";

interface DataPreviewProps {
  preview: PreviewData | null;
  onPageChange: (page: number) => void;
}

export default function DataPreview({ preview, onPageChange }: DataPreviewProps) {
  if (!preview) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-[#314159] bg-[#222d3f]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#314159] px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-[#f1faee]">Live spreadsheet preview</h3>
          <p className="text-xs text-[#a8dadc]/80">
            Page {preview.page} of {preview.total_pages} ({preview.total_rows.toLocaleString()} rows)
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            disabled={preview.page <= 1}
            onClick={() => onPageChange(preview.page - 1)}
            aria-label="Previous page"
            className="rounded-lg border border-[#314159] bg-[#151d29] p-1.5 text-[#f1faee] hover:border-[#2d8b8b] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            disabled={preview.page >= preview.total_pages}
            onClick={() => onPageChange(preview.page + 1)}
            aria-label="Next page"
            className="rounded-lg border border-[#314159] bg-[#151d29] p-1.5 text-[#f1faee] hover:border-[#2d8b8b] disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#314159] bg-[#151d29] text-[#a8dadc]">
            <tr>
              <th className="px-3 py-2.5 font-mono font-medium">#</th>
              {preview.columns.map((c) => (
                <th key={c} className="whitespace-nowrap px-4 py-2.5 font-semibold text-[#f1faee]">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#314159]/70">
            {preview.rows.map((row, idx) => (
              <tr key={idx} className="hover:bg-[#1a2332]/70">
                <td className="px-3 py-2 font-mono text-[#a8dadc]/70">
                  {(preview.page - 1) * preview.page_size + idx + 1}
                </td>
                {preview.columns.map((c) => {
                  const val = row[c];
                  return (
                    <td
                      key={c}
                      className="whitespace-nowrap px-4 py-2 font-mono text-[12px] text-[#f1faee]"
                    >
                      {val === null || val === undefined ? (
                        <span className="rounded bg-[#fb7185]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#fb7185]">
                          empty
                        </span>
                      ) : (
                        String(val)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
