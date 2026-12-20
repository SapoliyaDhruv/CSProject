export interface ConclusionItem {
  title: string;
  detail: string;
  type: string;
  is_significant?: boolean;
}

export interface DriverItem {
  feature: string;
  importance_pct: number;
  direction: string;
  correlation: number | null;
  p_value?: number | null;
  is_significant?: boolean;
}

export interface ParetoItem {
  column: string;
  top_category: string;
  top1_pct: number;
  top2_pct: number;
  breakdown: { category: string; value: number }[];
}

export interface AnomalyItem {
  row_number: number;
  reason: string;
  preview: Record<string, string | null>;
}

export interface LeaderboardItem {
  model: string;
  metric: string;
  score_pct: number;
  training_ms: number;
  is_best: boolean;
}

export interface InsightsData {
  target_column: string | null;
  available_targets: string[];
  model_metrics?: {
    best_model?: string;
    score_label: string;
    score_pct: number;
    confidence: string;
    cv_folds: number;
  } | null;
  leaderboard?: LeaderboardItem[];
  warnings?: string[];
  recommendations?: string[];
  conclusions: ConclusionItem[];
  drivers: DriverItem[];
  pareto: ParetoItem[];
  trend: {
    column: string | null;
    growth_pct?: number | null;
    peak_period?: string;
    points: {
      period: string;
      actual: number | null;
      forecast: number | null;
      lower: number | null;
      upper: number | null;
    }[];
  };
  anomalies: AnomalyItem[];
}

export interface SegmentsData {
  n_clusters: number;
  optimal_k?: number;
  silhouette_scores?: { k: number; score: number }[];
  features: string[];
  points: { row: number; segment: number; x: number; y: number }[];
  profiles: {
    segment: number;
    label: string;
    count: number;
    pct: number;
    averages: Record<string, number>;
  }[];
  message: string | null;
}

export interface SimulatorFeature {
  name: string;
  kind: "numeric" | "categorical";
  min?: number;
  max?: number;
  default: number | string;
  options?: string[];
}

export interface SimulatorSchema {
  target_column: string;
  baseline_avg: number;
  features: SimulatorFeature[];
}

export interface WhatIfResult {
  target_column: string;
  model_used?: string;
  prediction: number;
  lower_bound?: number;
  upper_bound?: number;
  baseline_avg: number;
  diff: number;
  diff_pct: number;
  unit: string;
  is_probability: boolean;
  explanations?: {
    feature: string;
    value: string | number;
    impact: number;
    summary: string;
  }[];
}

export interface GoalSeekResult {
  desired_target: number;
  achieved_prediction: number | null;
  changes: { feature: string; from: string | number; to: string | number }[];
}

export interface AskResult {
  answer: string;
  metric_label: string;
  chart_data: { label: string; value: number }[];
}

export interface SessionPayload {
  session_id: string;
  meta: { filename: string; rows: number; columns: number };
  insights: InsightsData;
  segments: SegmentsData;
  simulator_schema: SimulatorSchema | null;
}

export interface SampleDataset {
  name: string;
  label: string;
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export async function listSamples(): Promise<SampleDataset[]> {
  return handleJson(await fetch("/api/samples"));
}

export async function loadSample(name: string): Promise<SessionPayload> {
  return handleJson(await fetch(`/api/samples/${encodeURIComponent(name)}`, { method: "POST" }));
}

export async function uploadDataset(file: File): Promise<SessionPayload> {
  const form = new FormData();
  form.append("file", file);
  return handleJson(await fetch("/api/upload", { method: "POST", body: form }));
}

export async function refreshInsights(
  sessionId: string,
  target: string
): Promise<{ insights: InsightsData; simulator_schema: SimulatorSchema | null }> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/insights?target=${encodeURIComponent(target)}`)
  );
}

export async function refreshSegments(sessionId: string, k: number): Promise<SegmentsData> {
  return handleJson(await fetch(`/api/sessions/${sessionId}/segments?k=${k}`));
}

export async function runWhatIf(
  sessionId: string,
  targetColumn: string,
  inputs: Record<string, string | number>
): Promise<WhatIfResult> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/what-if`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_column: targetColumn, inputs }),
    })
  );
}

export async function askDataQuestion(sessionId: string, question: string): Promise<AskResult> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    })
  );
}

export async function runGoalSeek(
  sessionId: string,
  targetColumn: string,
  inputs: Record<string, string | number>,
  desiredTarget: number
): Promise<GoalSeekResult> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/goal-seek`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        target_column: targetColumn,
        inputs,
        desired_target: desiredTarget,
      }),
    })
  );
}

export async function runBatchPredict(
  sessionId: string,
  target: string,
  file: File
): Promise<Blob> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(
    `/api/sessions/${sessionId}/batch-predict?target=${encodeURIComponent(target)}`,
    { method: "POST", body: form }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Batch prediction failed");
  }
  return res.blob();
}
