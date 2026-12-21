import io
from pathlib import Path
import sqlite3
from typing import Any, Dict, List
import uuid

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.nl_to_sql import explain_sql_plain_english, get_sql_templates, translate_nl_to_sql
from app.sql_engine import execute_safe_sql, inspect_schema, profile_sqlite_table, register_table


app = FastAPI(title="QueryCraft DA API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SAMPLE_DIR = Path(__file__).resolve().parents[2] / "sample_data"
SESSIONS: Dict[str, sqlite3.Connection] = {}


class SqlRequest(BaseModel):
    sql: str


class NlRequest(BaseModel):
    question: str


def _get_conn(session_id: str) -> sqlite3.Connection:
    if session_id not in SESSIONS:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    return SESSIONS[session_id]


def _session_payload(session_id: str, conn: sqlite3.Connection) -> Dict[str, Any]:
    schema = inspect_schema(conn)
    return {
        "session_id": session_id,
        "schema": schema,
        "templates": get_sql_templates(schema),
    }


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.post("/api/demo")
def load_demo_database() -> Dict[str, Any]:
    sid = str(uuid.uuid4())[:8]
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    for csv_path in sorted(SAMPLE_DIR.glob("*.csv")):
        register_table(conn, csv_path.read_bytes(), csv_path.name)
    SESSIONS[sid] = conn
    return _session_payload(sid, conn)


@app.post("/api/sessions")
async def create_session(files: List[UploadFile] = File(...)) -> Dict[str, Any]:
    if not files:
        raise HTTPException(status_code=400, detail="Please upload at least one file.")
    sid = str(uuid.uuid4())[:8]
    conn = sqlite3.connect(":memory:", check_same_thread=False)
    try:
        for f in files:
            content = await f.read()
            register_table(conn, content, f.filename or "data.csv")
    except ValueError as exc:
        conn.close()
        raise HTTPException(status_code=400, detail=str(exc))
    SESSIONS[sid] = conn
    return _session_payload(sid, conn)


@app.post("/api/sessions/{session_id}/add-table")
async def add_table(session_id: str, file: UploadFile = File(...)) -> Dict[str, Any]:
    conn = _get_conn(session_id)
    try:
        content = await file.read()
        register_table(conn, content, file.filename or "extra_table.csv")
        return _session_payload(session_id, conn)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/sessions/{session_id}/schema")
def get_schema(session_id: str) -> Dict[str, Any]:
    conn = _get_conn(session_id)
    return _session_payload(session_id, conn)


@app.get("/api/sessions/{session_id}/profile/{table_name}")
def profile_table(session_id: str, table_name: str) -> Dict[str, Any]:
    conn = _get_conn(session_id)
    try:
        return profile_sqlite_table(conn, table_name)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/sessions/{session_id}/explain-sql")
def explain_sql(session_id: str, req: SqlRequest) -> Dict[str, str]:
    _get_conn(session_id)
    try:
        return {"explanation": explain_sql_plain_english(req.sql)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/query")
def run_query(session_id: str, req: SqlRequest) -> Dict[str, Any]:
    conn = _get_conn(session_id)
    try:
        return execute_safe_sql(conn, req.sql)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/nl-to-sql")
def nl_to_sql(session_id: str, req: NlRequest) -> Dict[str, Any]:
    conn = _get_conn(session_id)
    schema = inspect_schema(conn)
    try:
        generated = translate_nl_to_sql(req.question, schema)
        result = execute_safe_sql(conn, generated["sql"])
        return {
            "explanation": generated["explanation"],
            "result": result,
        }
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/export/csv")
def export_query_csv(session_id: str, req: SqlRequest):
    conn = _get_conn(session_id)
    try:
        res = execute_safe_sql(conn, req.sql, max_rows=50_000)
        df = pd.DataFrame(res["rows"], columns=res["columns"])
        buf = io.StringIO()
        df.to_csv(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="query_result.csv"'},
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/export/excel")
def export_query_excel(session_id: str, req: SqlRequest):
    conn = _get_conn(session_id)
    try:
        res = execute_safe_sql(conn, req.sql, max_rows=50_000)
        df = pd.DataFrame(res["rows"], columns=res["columns"])
        buf = io.BytesIO()
        with pd.ExcelWriter(buf, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="QueryResult")
        buf.seek(0)
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": 'attachment; filename="query_result.xlsx"'},
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
