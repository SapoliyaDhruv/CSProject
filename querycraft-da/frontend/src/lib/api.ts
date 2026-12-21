export interface TableColumn {
  name: string;
  type: string;
}

export interface TableSchema {
  name: string;
  rows: number;
  columns: TableColumn[];
}

export interface TableRelationship {
  from_table: string;
  to_table: string;
  column: string;
}

export interface SqlTemplate {
  label: string;
  sql: string;
}

export interface SessionInfo {
  session_id: string;
  schema: {
    tables: TableSchema[];
    relationships: TableRelationship[];
  };
  templates: SqlTemplate[];
}

export interface QueryResult {
  sql: string;
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  row_count: number;
  truncated: boolean;
  elapsed_ms: number;
  chart_hint: {
    can_chart: boolean;
    type: "bar" | "line" | "none";
    x: string | null;
    y: string | null;
    y_options?: string[];
  };
}

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export async function loadDemoDb(): Promise<SessionInfo> {
  return handleJson(await fetch("/api/demo", { method: "POST" }));
}

export async function createSqlSession(files: FileList): Promise<SessionInfo> {
  const form = new FormData();
  for (let i = 0; i < files.length; i++) {
    form.append("files", files[i]);
  }
  return handleJson(await fetch("/api/sessions", { method: "POST", body: form }));
}

export async function addTableToSession(sessionId: string, file: File): Promise<SessionInfo> {
  const form = new FormData();
  form.append("file", file);
  return handleJson(await fetch(`/api/sessions/${sessionId}/add-table`, { method: "POST", body: form }));
}

export async function runSqlQuery(sessionId: string, sql: string): Promise<QueryResult> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql }),
    })
  );
}

export async function runNlToSql(
  sessionId: string,
  question: string
): Promise<{ explanation: string; result: QueryResult }> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/nl-to-sql`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    })
  );
}

export interface TableProfile {
  table: string;
  rows: number;
  columns: {
    name: string;
    type: string;
    null_count: number;
    distinct_count: number;
    min: string | null;
    max: string | null;
    top_values: { value: string; count: number }[];
  }[];
}

export async function fetchTableProfile(sessionId: string, tableName: string): Promise<TableProfile> {
  return handleJson(await fetch(`/api/sessions/${sessionId}/profile/${encodeURIComponent(tableName)}`));
}

export async function explainSqlQuery(sessionId: string, sql: string): Promise<{ explanation: string }> {
  return handleJson(
    await fetch(`/api/sessions/${sessionId}/explain-sql`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sql }),
    })
  );
}

export async function exportQueryFile(
  sessionId: string,
  sql: string,
  format: "csv" | "excel"
): Promise<Blob> {
  const res = await fetch(`/api/sessions/${sessionId}/export/${format}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sql }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Export failed");
  }
  return res.blob();
}
