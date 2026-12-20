import io
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, StreamingResponse
from pydantic import BaseModel

from app.ingestion import parse_file_bytes
from app.insights import generate_insights
from app.qa import answer_data_question
from app.report import generate_executive_report
from app.segments import compute_segments
from app.simulator import batch_predict_df, get_simulator_schema, goal_seek, predict_what_if


app = FastAPI(title="InsightForge DA API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SAMPLE_DIR = Path(__file__).resolve().parents[2] / "sample_data"
SESSIONS: Dict[str, Dict[str, Any]] = {}


class WhatIfRequest(BaseModel):
    target_column: str
    inputs: Dict[str, Any] = {}


class AskRequest(BaseModel):
    question: str


class GoalSeekRequest(BaseModel):
    target_column: str
    inputs: Dict[str, Any] = {}
    desired_target: float


def _get_session(session_id: str) -> Dict[str, Any]:
    if session_id not in SESSIONS:
        raise HTTPException(status_code=404, detail=f"Session '{session_id}' not found.")
    return SESSIONS[session_id]


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.get("/api/samples")
def list_samples() -> List[Dict[str, str]]:
    if not SAMPLE_DIR.exists():
        return []
    return [
        {"name": p.name, "label": p.stem.replace("_", " ").title()}
        for p in sorted(SAMPLE_DIR.glob("*.csv"))
    ]


def _create_session(df: pd.DataFrame, meta: Dict[str, Any]) -> Dict[str, Any]:
    sid = str(uuid.uuid4())[:8]
    SESSIONS[sid] = {"df": df, "meta": meta}
    insights = generate_insights(df)
    segments = compute_segments(df, n_clusters=3)
    sim_schema = (
        get_simulator_schema(df, insights["target_column"])
        if insights["target_column"]
        else None
    )
    return {
        "session_id": sid,
        "meta": meta,
        "insights": insights,
        "segments": segments,
        "simulator_schema": sim_schema,
    }


@app.post("/api/upload")
async def upload_file(file: UploadFile = File(...)) -> Dict[str, Any]:
    try:
        content = await file.read()
        df, meta = parse_file_bytes(content, file.filename or "dataset.csv")
        return _create_session(df, meta)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to parse file: {exc}")


@app.post("/api/samples/{sample_name}")
def load_sample(sample_name: str) -> Dict[str, Any]:
    path = SAMPLE_DIR / sample_name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Sample dataset not found.")
    df, meta = parse_file_bytes(path.read_bytes(), sample_name)
    return _create_session(df, meta)


@app.get("/api/sessions/{session_id}/insights")
def get_insights(session_id: str, target: Optional[str] = Query(None)) -> Dict[str, Any]:
    s = _get_session(session_id)
    insights = generate_insights(s["df"], target_col=target)
    sim_schema = (
        get_simulator_schema(s["df"], insights["target_column"])
        if insights["target_column"]
        else None
    )
    return {"insights": insights, "simulator_schema": sim_schema}


@app.get("/api/sessions/{session_id}/segments")
def get_segments(session_id: str, k: int = Query(3, ge=2, le=6)) -> Dict[str, Any]:
    s = _get_session(session_id)
    return compute_segments(s["df"], n_clusters=k)


@app.post("/api/sessions/{session_id}/what-if")
def run_what_if(session_id: str, req: WhatIfRequest) -> Dict[str, Any]:
    s = _get_session(session_id)
    try:
        return predict_what_if(s["df"], req.target_column, req.inputs)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/goal-seek")
def run_goal_seek(session_id: str, req: GoalSeekRequest) -> Dict[str, Any]:
    s = _get_session(session_id)
    try:
        return goal_seek(s["df"], req.target_column, req.inputs, req.desired_target)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/batch-predict")
async def run_batch_predict(
    session_id: str,
    target: str = Query(...),
    file: UploadFile = File(...),
):
    s = _get_session(session_id)
    try:
        content = await file.read()
        score_df, _ = parse_file_bytes(content, file.filename or "batch.csv")
        out_df = batch_predict_df(s["df"], target, score_df)
        buf = io.StringIO()
        out_df.to_csv(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="scored_{target}.csv"'},
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/ask")
def ask_question(session_id: str, req: AskRequest) -> Dict[str, Any]:
    s = _get_session(session_id)
    try:
        return answer_data_question(s["df"], req.question)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/sessions/{session_id}/export/report", response_class=HTMLResponse)
def export_report(session_id: str, target: Optional[str] = Query(None)):
    s = _get_session(session_id)
    insights = generate_insights(s["df"], target_col=target)
    segments = compute_segments(s["df"], n_clusters=3)
    html_doc = generate_executive_report(s["meta"]["filename"], insights, segments)
    stem = Path(s["meta"]["filename"]).stem
    return HTMLResponse(
        content=html_doc,
        headers={"Content-Disposition": f'attachment; filename="{stem}_insights_report.html"'},
    )
