export interface ColumnAudit {
  name: string;
  dtype: string;
  inferred_kind: string;
  pii_type?: string | null;
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  is_constant: boolean;
  has_whitespace_issues: boolean;
  top_values?: { value: string; count: number }[];
  sample_values: (string | null)[];
  min?: number;
  q1?: number;
  median?: number;
  q3?: number;
  max?: number;
  mean?: number;
  std?: number;
  skewness?: number;
  kurtosis?: number;
  outlier_count?: number;
}

export interface CleaningSuggestion {
  id: string;
  title: string;
  description: string;
  action: string;
  params: Record<string, unknown>;
  cta: string;
}

export interface OverviewMetrics {
  rows: number;
  columns: number;
  duplicate_rows: number;
  duplicate_pct: number;
  total_missing: number;
  missing_pct: number;
  memory_kb: number;
  numeric_count: number;
  categorical_count: number;
  datetime_count: number;
  quality_score: number;
}

export interface SessionData {
  session_id: string;
  meta: {
    filename: string;
    format?: string;
    sheet_name?: string;
    encoding: string;
    delimiter: string;
    file_size_bytes: number;
  };
  original_overview: OverviewMetrics;
  profile: {
    overview: OverviewMetrics;
    ai_summary?: string;
    suggestions?: CleaningSuggestion[];
    columns_audit: ColumnAudit[];
    visuals: {
      missing_by_column: { column: string; missing_count: number; missing_pct: number }[];
      missing_matrix?: { columns: string[]; rows: boolean[][] };
      numeric_distributions: { column: string; bins: { range: string; count: number }[] }[];
      categorical_distributions: { column: string; top_values: { value: string; count: number }[] }[];
      correlation_matrix: { columns: string[]; matrix: number[][] };
      outlier_ranges?: {
        column: string;
        min: number;
        q1: number;
        median: number;
        q3: number;
        max: number;
        outlier_count: number;
      }[];
      scatter_columns?: string[];
      scatter_sample?: Record<string, number>[];
      all_columns?: string[];
      chart_sample?: Record<string, string | number | null>[];
    };
  };
  steps: { action: string; params: Record<string, unknown>; summary: string }[];
  can_undo: boolean;
}

export interface PreviewData {
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  page: number;
  page_size: number;
  total_rows: number;
  total_pages: number;
}

export interface SampleDataset {
  name: string;
  label: string;
}

export interface PresetItem {
  name: string;
  step_count: number;
  steps: { action: string; params: Record<string, unknown> }[];
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export async function listSamples(): Promise<SampleDataset[]> {
  const res = await fetch("/api/samples");
  return handleJson(res);
}

export async function loadSample(name: string): Promise<SessionData> {
  const res = await fetch(`/api/samples/${encodeURIComponent(name)}`, { method: "POST" });
  return handleJson(res);
}

export async function inspectExcelSheets(file: File): Promise<{ filename: string; sheets: string[] }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload/inspect-excel", { method: "POST", body: form });
  return handleJson(res);
}

export async function uploadCsv(file: File, sheetName?: string): Promise<SessionData> {
  const form = new FormData();
  form.append("file", file);
  const url = sheetName
    ? `/api/upload?sheet_name=${encodeURIComponent(sheetName)}`
    : "/api/upload";
  const res = await fetch(url, { method: "POST", body: form });
  return handleJson(res);
}

export async function fetchPreview(sessionId: string, page = 1, pageSize = 25): Promise<PreviewData> {
  const res = await fetch(`/api/sessions/${sessionId}/preview?page=${page}&page_size=${pageSize}`);
  return handleJson(res);
}

export async function applyCleanStep(
  sessionId: string,
  action: string,
  params: Record<string, unknown> = {}
): Promise<SessionData> {
  const res = await fetch(`/api/sessions/${sessionId}/clean`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, params }),
  });
  return handleJson(res);
}

export async function runNaturalLanguageClean(
  sessionId: string,
  instruction: string
): Promise<SessionData> {
  const res = await fetch(`/api/sessions/${sessionId}/nl-clean`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ instruction }),
  });
  return handleJson(res);
}

export async function runAutoClean(sessionId: string): Promise<SessionData> {
  const res = await fetch(`/api/sessions/${sessionId}/auto-clean`, { method: "POST" });
  return handleJson(res);
}

export async function undoStep(sessionId: string): Promise<SessionData> {
  const res = await fetch(`/api/sessions/${sessionId}/undo`, { method: "POST" });
  return handleJson(res);
}

export async function resetSession(sessionId: string): Promise<SessionData> {
  const res = await fetch(`/api/sessions/${sessionId}/reset`, { method: "POST" });
  return handleJson(res);
}

export async function listPresets(): Promise<PresetItem[]> {
  const res = await fetch("/api/presets");
  return handleJson(res);
}

export async function savePreset(sessionId: string, name: string): Promise<PresetItem> {
  const res = await fetch(`/api/sessions/${sessionId}/save-preset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  return handleJson(res);
}

export async function applyPreset(sessionId: string, name: string): Promise<SessionData> {
  const res = await fetch(
    `/api/sessions/${sessionId}/apply-preset/${encodeURIComponent(name)}`,
    { method: "POST" }
  );
  return handleJson(res);
}

export async function fetchPythonScript(sessionId: string, mode: "analysis" | "ml"): Promise<string> {
  const res = await fetch(`/api/sessions/${sessionId}/export/script?mode=${mode}`);
  if (!res.ok) throw new Error("Failed to generate script");
  return res.text();
}

export async function importPipelineJson(
  sessionId: string,
  steps: { action: string; params: Record<string, unknown> }[]
): Promise<SessionData> {
  const res = await fetch(`/api/sessions/${sessionId}/import/pipeline`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ steps }),
  });
  return handleJson(res);
}

export interface ValidationRule {
  column: string;
  rule_type: "not_null" | "unique" | "range" | "regex";
  min?: string;
  max?: string;
  pattern?: string;
}

export interface ValidationResult {
  column: string;
  rule_type: string;
  description?: string;
  message?: string;
  passed: boolean;
  violations: number;
  failing_rows: number[];
}

export async function validateDataset(
  sessionId: string,
  rules: ValidationRule[]
): Promise<{ results: ValidationResult[] }> {
  const res = await fetch(`/api/sessions/${sessionId}/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rules }),
  });
  return handleJson(res);
}
