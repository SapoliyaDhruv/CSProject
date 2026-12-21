"use client";

import { useState } from "react";
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  MessageSquare,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
  Wand2,
} from "lucide-react";
import type { CleaningSuggestion, ColumnAudit, PresetItem } from "@/lib/api";

interface CleaningStudioProps {
  columns: ColumnAudit[];
  steps: { action: string; summary: string }[];
  suggestions?: CleaningSuggestion[];
  aiSummary?: string;
  presets: PresetItem[];
  canUndo: boolean;
  busy: boolean;
  onAutoClean: () => void;
  onNaturalLanguageClean: (instruction: string) => void;
  onImportPipeline: (file: File) => void;
  onSavePreset: (name: string) => void;
  onApplyPreset: (name: string) => void;
  onUndo: () => void;
  onReset: () => void;
  onApplyAction: (action: string, params?: Record<string, unknown>) => void;
}

const EXAMPLE_PROMPTS = [
  "Remove duplicate rows",
  "Fill empty cells with middle value",
  "Trim extra spaces",
];

export default function CleaningStudio({
  columns,
  steps,
  suggestions = [],
  aiSummary,
  presets,
  canUndo,
  busy,
  onAutoClean,
  onNaturalLanguageClean,
  onImportPipeline,
  onSavePreset,
  onApplyPreset,
  onUndo,
  onReset,
  onApplyAction,
}: CleaningStudioProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selectedCols, setSelectedCols] = useState<string[]>([]);
  const [nlText, setNlText] = useState("");
  const [imputeStrategy, setImputeStrategy] = useState("auto");
  const [outlierMethod, setOutlierMethod] = useState("iqr");
  const [outlierTreatment, setOutlierTreatment] = useState("cap");
  const [textCase, setTextCase] = useState("title");
  const [encodeMethod, setEncodeMethod] = useState("onehot");
  const [scaleMethod, setScaleMethod] = useState("standard");

  const [formulaName, setFormulaName] = useState("");
  const [formulaExpr, setFormulaExpr] = useState("");
  const [splitCol, setSplitCol] = useState("");
  const [splitDelim, setSplitDelim] = useState(" ");
  const [splitNames, setSplitNames] = useState("first_part, second_part");
  const [castCol, setCastCol] = useState("");
  const [castType, setCastType] = useState("string");
  const [presetName, setPresetName] = useState("");

  const toggleCol = (name: string) => {
    setSelectedCols((prev) =>
      prev.includes(name) ? prev.filter((c) => c !== name) : [...prev, name]
    );
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Left 2 Columns: Calm, Guided Workspace */}
      <div className="space-y-4 lg:col-span-2">
        {/* 1. Primary One-Click Action */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#2d8b8b]/50 bg-[#2d8b8b]/15 p-6">
          <div className="max-w-lg">
            <h3 className="text-lg font-bold text-[#f1faee]">
              Fix common problems in 1 click
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[#a8dadc]">
              Not sure where to start? Click this button and we will automatically remove duplicate rows, fill blank cells, fix dates and prices, and clean up extra spaces.
            </p>
          </div>
          <button
            disabled={busy}
            onClick={onAutoClean}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2d8b8b] px-5 py-3 text-sm font-semibold text-[#f1faee] transition-colors hover:bg-[#36a3a3] disabled:opacity-50"
          >
            <Wand2 className="h-4 w-4" />
            {busy ? "Cleaning..." : "Auto-clean my file"}
          </button>
        </div>

        {/* AI Summary & Smart Suggestions */}
        {(aiSummary || suggestions.length > 0) && (
          <div className="rounded-xl border border-[#314159] bg-[#222d3f] p-5">
            {aiSummary && (
              <div className="mb-3 flex items-start gap-2 text-xs leading-relaxed text-[#f1faee]">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#a8dadc]" />
                <span>{aiSummary}</span>
              </div>
            )}
            {suggestions.length > 0 && (
              <div className="space-y-2 border-t border-[#314159] pt-3">
                <div className="text-xs font-semibold text-[#a8dadc]">
                  Smart suggestions (1-click fixes)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {suggestions.slice(0, 4).map((sg) => (
                    <div
                      key={sg.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#314159] bg-[#151d29] p-2.5 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#f1faee]">{sg.title}</div>
                        <div className="text-[11px] text-[#a8dadc]/75">{sg.description}</div>
                      </div>
                      <button
                        disabled={busy}
                        onClick={() => onApplyAction(sg.action, sg.params)}
                        className="shrink-0 rounded-md bg-[#2d8b8b] px-2.5 py-1.5 text-[11px] font-semibold text-[#f1faee] hover:bg-[#36a3a3]"
                      >
                        {sg.cta}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. Plain-English Instruction Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!nlText.trim()) return;
            onNaturalLanguageClean(nlText);
            setNlText("");
          }}
          className="rounded-xl border border-[#314159] bg-[#222d3f] p-5"
        >
          <label className="mb-1 flex items-center gap-2 text-sm font-semibold text-[#f1faee]">
            <MessageSquare className="h-4 w-4 text-[#a8dadc]" />
            Or tell us what to fix in plain English
          </label>
          <p className="mb-3 text-xs text-[#a8dadc]/80">
            Type a simple request below, or click one of the examples.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={nlText}
              onChange={(e) => setNlText(e.target.value)}
              placeholder='Example: "remove duplicates and fill empty cells"'
              className="flex-1 rounded-lg border border-[#314159] bg-[#151d29] px-3.5 py-2.5 text-sm text-[#f1faee] placeholder:text-[#a8dadc]/50 focus:border-[#2d8b8b] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !nlText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2d8b8b] px-4 py-2.5 text-sm font-semibold text-[#f1faee] hover:bg-[#36a3a3] disabled:opacity-40"
            >
              <Play className="h-4 w-4" /> Apply
            </button>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#a8dadc]/70">Try:</span>
            {EXAMPLE_PROMPTS.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => setNlText(ex)}
                className="rounded-md border border-[#314159] bg-[#151d29] px-2.5 py-1 text-xs text-[#a8dadc] hover:border-[#2d8b8b] hover:text-[#f1faee]"
              >
                {ex}
              </button>
            ))}
          </div>
        </form>

        {/* 3. Collapsible Manual Tools (Hidden by default so the screen stays calm) */}
        <div className="overflow-hidden rounded-xl border border-[#314159] bg-[#222d3f]">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-[#1a2332]/40"
          >
            <div className="flex items-center gap-2.5">
              <SlidersHorizontal className="h-4 w-4 text-[#a8dadc]" />
              <div>
                <div className="text-sm font-semibold text-[#f1faee]">
                  Manual cleaning tools (optional)
                </div>
                <div className="text-xs text-[#a8dadc]/80">
                  Open this if you want to fix individual columns, add formulas, or split text.
                </div>
              </div>
            </div>
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 text-[#a8dadc]" />
            ) : (
              <ChevronDown className="h-4 w-4 text-[#a8dadc]" />
            )}
          </button>

          {showAdvanced && (
            <div className="space-y-4 border-t border-[#314159] p-5">
              {/* Column Filter */}
              <div className="rounded-lg border border-[#314159] bg-[#151d29] p-3.5">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f1faee]">
                    Pick specific columns (leave empty to apply to all)
                  </span>
                  {selectedCols.length > 0 && (
                    <button
                      onClick={() => setSelectedCols([])}
                      className="text-xs font-medium text-[#a8dadc] hover:underline"
                    >
                      Clear ({selectedCols.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {columns.map((c) => {
                    const active = selectedCols.includes(c.name);
                    return (
                      <button
                        key={c.name}
                        onClick={() => toggleCol(c.name)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "border-[#2d8b8b] bg-[#2d8b8b] text-[#f1faee]"
                            : "border-[#314159] bg-[#222d3f] text-[#a8dadc] hover:border-[#2d8b8b]"
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Basic Fixes */}
                <div className="space-y-2.5 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Quick fixes</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={busy}
                      onClick={() => onApplyAction("standardize_columns")}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-left text-xs text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Clean column names
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => onApplyAction("remove_duplicates", { subset: selectedCols })}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-left text-xs text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Remove duplicates
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => onApplyAction("trim_whitespace", { columns: selectedCols })}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-left text-xs text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Trim extra spaces
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => onApplyAction("parse_numeric_strings", { columns: selectedCols })}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-left text-xs text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Convert $ &amp; % to numbers
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => onApplyAction("drop_high_missing_columns", { threshold_pct: 50 })}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-left text-xs text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Drop mostly empty cols
                    </button>
                    <button
                      disabled={busy || selectedCols.length === 0}
                      onClick={() => onApplyAction("drop_columns", { columns: selectedCols })}
                      className="rounded-lg border border-[#fb7185]/40 bg-[#fb7185]/10 px-2.5 py-2 text-left text-xs text-[#fb7185] disabled:opacity-40"
                    >
                      Delete selected cols
                    </button>
                  </div>
                </div>

                {/* Fill Empty Cells */}
                <div className="space-y-2.5 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Fill blank cells</h4>
                  <select
                    value={imputeStrategy}
                    onChange={(e) => setImputeStrategy(e.target.value)}
                    className="w-full rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-xs text-[#f1faee]"
                  >
                    <option value="auto">Smart fill (recommended)</option>
                    <option value="mean">Use average value</option>
                    <option value="median">Use middle value</option>
                    <option value="mode">Use most common value</option>
                    <option value="constant">Fill with &quot;Unknown&quot;</option>
                    <option value="drop_rows">Delete rows with blanks</option>
                  </select>
                  <button
                    disabled={busy}
                    onClick={() =>
                      onApplyAction("impute_missing", {
                        strategy: imputeStrategy,
                        columns: selectedCols,
                      })
                    }
                    className="w-full rounded-lg bg-[#2d8b8b] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:bg-[#36a3a3]"
                  >
                    Fill blank cells
                  </button>
                </div>

                {/* Extreme Values & Dates */}
                <div className="space-y-2.5 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Unusual spikes &amp; dates</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={outlierMethod}
                      onChange={(e) => setOutlierMethod(e.target.value)}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-2 text-xs text-[#f1faee]"
                    >
                      <option value="iqr">Normal range</option>
                      <option value="zscore">Strict range</option>
                    </select>
                    <select
                      value={outlierTreatment}
                      onChange={(e) => setOutlierTreatment(e.target.value)}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-2 text-xs text-[#f1faee]"
                    >
                      <option value="cap">Adjust to limit</option>
                      <option value="remove">Remove rows</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      disabled={busy}
                      onClick={() =>
                        onApplyAction("handle_outliers", {
                          method: outlierMethod,
                          treatment: outlierTreatment,
                          columns: selectedCols,
                        })
                      }
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-xs font-medium text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Fix spikes
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        onApplyAction("parse_dates", {
                          columns: selectedCols,
                          extract_features: true,
                        })
                      }
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-2 text-xs font-medium text-[#f1faee] hover:border-[#2d8b8b]"
                    >
                      Fix dates
                    </button>
                  </div>
                </div>

                {/* Text Case & ML Prep */}
                <div className="space-y-2.5 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Text casing &amp; ML prep</h4>
                  <div className="flex gap-2">
                    <select
                      value={textCase}
                      onChange={(e) => setTextCase(e.target.value)}
                      className="flex-1 rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 text-xs text-[#f1faee]"
                    >
                      <option value="title">Title Case</option>
                      <option value="lower">lowercase</option>
                      <option value="upper">UPPERCASE</option>
                    </select>
                    <button
                      disabled={busy || selectedCols.length === 0}
                      onClick={() =>
                        onApplyAction("standardize_text_case", {
                          columns: selectedCols,
                          case: textCase,
                        })
                      }
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-1.5 text-xs text-[#f1faee] disabled:opacity-40"
                    >
                      Apply
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex">
                      <select
                        value={encodeMethod}
                        onChange={(e) => setEncodeMethod(e.target.value)}
                        className="w-full rounded-l-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 text-xs text-[#f1faee]"
                      >
                        <option value="onehot">One-Hot</option>
                        <option value="label">Number ID</option>
                      </select>
                      <button
                        disabled={busy}
                        onClick={() =>
                          onApplyAction("encode_categorical", {
                            method: encodeMethod,
                            columns: selectedCols,
                          })
                        }
                        className="rounded-r-lg border border-l-0 border-[#314159] bg-[#2d8b8b] px-2 py-1.5 text-xs font-semibold text-[#f1faee]"
                      >
                        Encode
                      </button>
                    </div>
                    <div className="flex">
                      <select
                        value={scaleMethod}
                        onChange={(e) => setScaleMethod(e.target.value)}
                        className="w-full rounded-l-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 text-xs text-[#f1faee]"
                      >
                        <option value="standard">Standard</option>
                        <option value="minmax">0 to 1</option>
                      </select>
                      <button
                        disabled={busy}
                        onClick={() =>
                          onApplyAction("scale_numeric", {
                            method: scaleMethod,
                            columns: selectedCols,
                          })
                        }
                        className="rounded-r-lg border border-l-0 border-[#314159] bg-[#2d8b8b] px-2 py-1.5 text-xs font-semibold text-[#f1faee]"
                      >
                        Scale
                      </button>
                    </div>
                  </div>
                </div>

                {/* Formula & Split */}
                <div className="space-y-2 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Add formula column</h4>
                  <input
                    type="text"
                    value={formulaName}
                    onChange={(e) => setFormulaName(e.target.value)}
                    placeholder="New name (e.g. net_total)"
                    className="w-full rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-1.5 text-xs text-[#f1faee]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formulaExpr}
                      onChange={(e) => setFormulaExpr(e.target.value)}
                      placeholder="revenue * quantity"
                      className="flex-1 rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-1.5 font-mono text-xs text-[#f1faee]"
                    />
                    <button
                      disabled={busy || !formulaName.trim() || !formulaExpr.trim()}
                      onClick={() => {
                        onApplyAction("add_formula_column", {
                          name: formulaName,
                          expression: formulaExpr,
                        });
                        setFormulaName("");
                        setFormulaExpr("");
                      }}
                      className="rounded-lg bg-[#2d8b8b] px-3 py-1.5 text-xs font-semibold text-[#f1faee] disabled:opacity-40"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Split text column</h4>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={splitCol}
                      onChange={(e) => setSplitCol(e.target.value)}
                      className="col-span-2 rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 text-xs text-[#f1faee]"
                    >
                      <option value="">Choose column...</option>
                      {columns.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={splitDelim}
                      onChange={(e) => setSplitDelim(e.target.value)}
                      placeholder="Space"
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 font-mono text-xs text-[#f1faee]"
                    />
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={splitNames}
                      onChange={(e) => setSplitNames(e.target.value)}
                      placeholder="first_name, last_name"
                      className="flex-1 rounded-lg border border-[#314159] bg-[#222d3f] px-2.5 py-1.5 text-xs text-[#f1faee]"
                    />
                    <button
                      disabled={busy || !splitCol}
                      onClick={() =>
                        onApplyAction("split_column", {
                          column: splitCol,
                          delimiter: splitDelim,
                          new_columns: splitNames
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="rounded-lg bg-[#2d8b8b] px-3 py-1.5 text-xs font-semibold text-[#f1faee] disabled:opacity-40"
                    >
                      Split
                    </button>
                  </div>
                </div>

                {/* Data Type Override & Mask PII */}
                <div className="space-y-2 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Change column type &amp; Privacy</h4>
                  <div className="flex gap-2">
                    <select
                      value={castCol}
                      onChange={(e) => setCastCol(e.target.value)}
                      className="flex-1 rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 text-xs text-[#f1faee]"
                    >
                      <option value="">Column...</option>
                      {columns.map((c) => (
                        <option key={c.name} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={castType}
                      onChange={(e) => setCastType(e.target.value)}
                      className="rounded-lg border border-[#314159] bg-[#222d3f] px-2 py-1.5 text-xs text-[#f1faee]"
                    >
                      <option value="string">Text</option>
                      <option value="int">Whole Number</option>
                      <option value="float">Decimal</option>
                      <option value="datetime">Date</option>
                      <option value="category">Category</option>
                    </select>
                    <button
                      disabled={busy || !castCol}
                      onClick={() => onApplyAction("cast_type", { column: castCol, target_type: castType })}
                      className="rounded-lg bg-[#2d8b8b] px-2.5 py-1.5 text-xs font-semibold text-[#f1faee] disabled:opacity-40"
                    >
                      Set
                    </button>
                  </div>
                  <button
                    disabled={busy || selectedCols.length === 0}
                    onClick={() => onApplyAction("mask_pii", { columns: selectedCols })}
                    className="w-full rounded-lg border border-[#314159] bg-[#222d3f] px-3 py-1.5 text-xs font-medium text-[#a8dadc] hover:border-[#2d8b8b] disabled:opacity-40"
                  >
                    Mask PII (emails/phones) in selected cols
                  </button>
                </div>

                {/* Import Pipeline JSON */}
                <div className="space-y-2 rounded-lg border border-[#314159] bg-[#151d29] p-4">
                  <h4 className="text-xs font-semibold text-[#f1faee]">Import pipeline (.json)</h4>
                  <p className="text-[11px] text-[#a8dadc]/75">
                    Replay a previously exported pipeline.json on this dataset.
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#314159] bg-[#222d3f] px-3 py-2 text-xs font-semibold text-[#f1faee] hover:border-[#2d8b8b]">
                    <Upload className="h-3.5 w-3.5 text-[#a8dadc]" />
                    Choose pipeline.json
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onImportPipeline(f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Sidebar: Plain-English Guide + Undo & History */}
      <div className="flex flex-col gap-4">
        {/* Friendly Side Note Guide */}
        <div className="rounded-xl border border-[#2d8b8b]/40 bg-[#222d3f] p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#f1faee]">
            <HelpCircle className="h-4 w-4 text-[#a8dadc]" />
            Quick guide (how this works)
          </div>
          <ol className="space-y-2 text-xs leading-relaxed text-[#a8dadc]">
            <li>
              <strong className="text-[#f1faee]">1. Clean:</strong> Click{" "}
              <strong className="text-[#f1faee]">Auto-clean my file</strong> to fix common issues automatically.
            </li>
            <li>
              <strong className="text-[#f1faee]">2. Check:</strong> Scroll down to view your updated spreadsheet live.
            </li>
            <li>
              <strong className="text-[#f1faee]">3. Undo anytime:</strong> If you don&apos;t like a change, click{" "}
              <strong className="text-[#f1faee]">Undo</strong> below.
            </li>
            <li>
              <strong className="text-[#f1faee]">4. Save:</strong> Click{" "}
              <strong className="text-[#f1faee]">3. Download fresh data</strong> at the top to export your clean file.
            </li>
          </ol>
        </div>

        {/* Changes Applied */}
        <div className="flex flex-1 flex-col rounded-xl border border-[#314159] bg-[#222d3f] p-4">
          <div className="mb-3 flex items-center justify-between border-b border-[#314159] pb-3">
            <div>
              <h3 className="text-sm font-semibold text-[#f1faee]">Changes applied</h3>
              <p className="text-xs text-[#a8dadc]/80">{steps.length} step(s) run</p>
            </div>
            <div className="flex gap-1.5">
              <button
                disabled={busy || !canUndo}
                onClick={onUndo}
                className="inline-flex items-center gap-1 rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-xs font-medium text-[#f1faee] hover:border-[#2d8b8b] disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" /> Undo
              </button>
              <button
                disabled={busy || steps.length === 0}
                onClick={onReset}
                className="inline-flex items-center gap-1 rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-xs font-medium text-[#fb7185] hover:border-[#fb7185]/60 disabled:opacity-40"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </div>

          <div className="max-h-56 flex-1 space-y-2 overflow-y-auto">
            {steps.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#a8dadc]/70">
                No changes yet. Click <strong>Auto-clean my file</strong> to start.
              </div>
            ) : (
              steps.map((st, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-[#314159] bg-[#151d29] p-2.5 text-xs"
                >
                  <div className="font-semibold text-[#a8dadc]">Step {idx + 1}</div>
                  <div className="mt-0.5 text-[#f1faee]">{st.summary}</div>
                </div>
              ))
            )}
          </div>

          {/* Compact Save Preset */}
          <div className="mt-4 border-t border-[#314159] pt-3">
            <div className="mb-2 text-xs font-semibold text-[#f1faee]">
              Save steps for next time
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Preset name..."
                className="flex-1 rounded-lg border border-[#314159] bg-[#151d29] px-2.5 py-1.5 text-xs text-[#f1faee]"
              />
              <button
                disabled={busy || steps.length === 0 || !presetName.trim()}
                onClick={() => {
                  onSavePreset(presetName);
                  setPresetName("");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#2d8b8b] px-3 py-1.5 text-xs font-semibold text-[#f1faee] hover:bg-[#36a3a3] disabled:opacity-40"
              >
                <BookmarkPlus className="h-3.5 w-3.5" /> Save
              </button>
            </div>
            {presets.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {presets.map((p) => (
                  <button
                    key={p.name}
                    disabled={busy}
                    onClick={() => onApplyPreset(p.name)}
                    className="rounded-md border border-[#314159] bg-[#151d29] px-2 py-1 text-[11px] font-medium text-[#a8dadc] hover:border-[#2d8b8b] hover:text-[#f1faee]"
                  >
                    {p.name} ({p.step_count})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
