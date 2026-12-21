import io
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, PlainTextResponse, StreamingResponse
from pydantic import BaseModel
from sklearn.preprocessing import StandardScaler

from app.cleaner import apply_cleaning_action, run_smart_auto_clean
from app.codegen import generate_jupyter_notebook, generate_python_script
from app.ingestion import list_excel_sheets, parse_csv_bytes, parse_uploaded_bytes
from app.nl_cleaner import parse_natural_language_command
from app.presets import get_preset_steps, list_presets, save_preset
from app.profiler import profile_dataframe
from app.report import generate_html_report
from app.store import store
from app.validator import evaluate_validation_rules


app = FastAPI(title="DataForge DA API", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SAMPLE_DIR = Path(__file__).resolve().parents[2] / "sample_data"


class CleanActionRequest(BaseModel):
    action: str
    params: Dict[str, Any] = {}


class NaturalLanguageRequest(BaseModel):
    instruction: str


class PresetSaveRequest(BaseModel):
    name: str


class ValidationRulesRequest(BaseModel):
    rules: List[Dict[str, Any]]


class PipelineImportRequest(BaseModel):
    steps: List[Dict[str, Any]]


def _build_session_response(session_id: str) -> Dict[str, Any]:
    s = store.get(session_id)
    current_profile = profile_dataframe(s.current_df)
    original_profile = profile_dataframe(s.original_df)
    return {
        "session_id": s.session_id,
        "meta": s.meta,
        "original_overview": original_profile["overview"],
        "profile": current_profile,
        "steps": [
            {"action": st.action, "params": st.params, "summary": st.summary}
            for st in s.steps
        ],
        "can_undo": len(s.history) > 0,
    }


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


@app.post("/api/upload/inspect-excel")
async def inspect_excel(file: UploadFile = File(...)) -> Dict[str, Any]:
    try:
        content = await file.read()
        sheets = list_excel_sheets(content)
        return {"filename": file.filename, "sheets": sheets}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to read Excel workbook: {exc}")


@app.post("/api/upload")
async def upload_file(
    file: UploadFile = File(...),
    sheet_name: Optional[str] = Query(None),
) -> Dict[str, Any]:
    try:
        content = await file.read()
        df, meta = parse_uploaded_bytes(content, file.filename or "dataset.csv", sheet_name=sheet_name)
        session = store.create(df, meta)
        return _build_session_response(session.session_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to parse file: {exc}")


@app.post("/api/samples/{sample_name}")
def load_sample(sample_name: str) -> Dict[str, Any]:
    sample_path = SAMPLE_DIR / sample_name
    if not sample_path.exists() or sample_path.suffix.lower() != ".csv":
        raise HTTPException(status_code=404, detail="Sample dataset not found.")
    content = sample_path.read_bytes()
    df, meta = parse_csv_bytes(content, sample_name)
    session = store.create(df, meta)
    return _build_session_response(session.session_id)


@app.get("/api/sessions/{session_id}")
def get_session(session_id: str) -> Dict[str, Any]:
    try:
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.get("/api/sessions/{session_id}/preview")
def preview_data(
    session_id: str,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=100),
) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    df = s.current_df
    total_rows = len(df)
    start = (page - 1) * page_size
    end = start + page_size
    slice_df = df.iloc[start:end]

    records = []
    for _, row in slice_df.iterrows():
        rec = {}
        for col in df.columns:
            val = row[col]
            rec[str(col)] = None if pd.isna(val) else (val.isoformat() if hasattr(val, "isoformat") else val)
        records.append(rec)

    return {
        "columns": [str(c) for c in df.columns],
        "rows": records,
        "page": page,
        "page_size": page_size,
        "total_rows": total_rows,
        "total_pages": max(1, (total_rows + page_size - 1) // page_size),
    }


@app.post("/api/sessions/{session_id}/clean")
def clean_step(session_id: str, req: CleanActionRequest) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        new_df, summary = apply_cleaning_action(s.current_df, req.action, req.params)
        s.push_state(new_df, req.action, req.params, summary)
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/nl-clean")
def nl_clean(session_id: str, req: NaturalLanguageRequest) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        planned = parse_natural_language_command(
            req.instruction, [str(c) for c in s.current_df.columns]
        )
        for action, params in planned:
            new_df, summary = apply_cleaning_action(s.current_df, action, params)
            s.push_state(new_df, action, params, summary)
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/auto-clean")
def auto_clean(session_id: str) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        _, executed = run_smart_auto_clean(s.current_df)
        for action, params, _ in executed:
            new_df, summary = apply_cleaning_action(s.current_df, action, params)
            s.push_state(new_df, action, params, summary)
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/sessions/{session_id}/undo")
def undo_step(session_id: str) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        if not s.undo():
            raise HTTPException(status_code=400, detail="Nothing to undo.")
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@app.post("/api/sessions/{session_id}/reset")
def reset_session(session_id: str) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        s.reset()
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


# --- Presets ---
@app.get("/api/presets")
def get_presets() -> List[Dict[str, Any]]:
    return list_presets()


@app.post("/api/sessions/{session_id}/save-preset")
def save_session_preset(session_id: str, req: PresetSaveRequest) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        steps = [{"action": st.action, "params": st.params} for st in s.steps]
        return save_preset(req.name, steps)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/sessions/{session_id}/apply-preset/{preset_name}")
def apply_saved_preset(session_id: str, preset_name: str) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        steps = get_preset_steps(preset_name)
        for st in steps:
            new_df, summary = apply_cleaning_action(s.current_df, st["action"], st.get("params", {}))
            s.push_state(new_df, st["action"], st.get("params", {}), summary)
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


def _prepare_export_df(df: pd.DataFrame, mode: str) -> pd.DataFrame:
    out = df.copy()
    if mode == "ml":
        cat_cols = out.select_dtypes(include=["object", "string", "category"]).columns.tolist()
        if cat_cols:
            out = pd.get_dummies(out, columns=cat_cols, drop_first=False, dtype=int)
        num_cols = out.select_dtypes(include=[np.number]).columns.tolist()
        if num_cols:
            out[num_cols] = np.round(
                StandardScaler().fit_transform(out[num_cols].fillna(0)), 4
            )
    return out


@app.get("/api/sessions/{session_id}/export/csv")
def export_csv(
    session_id: str,
    mode: str = Query("analysis", pattern="^(analysis|ml)$"),
):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    export_df = _prepare_export_df(s.current_df, mode)
    buf = io.StringIO()
    export_df.to_csv(buf, index=False)
    buf.seek(0)

    stem = Path(s.meta.get("filename", "dataset.csv")).stem
    out_name = f"{stem}_fresh_{mode}.csv"
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
    )


@app.get("/api/sessions/{session_id}/export/excel")
def export_excel(
    session_id: str,
    mode: str = Query("analysis", pattern="^(analysis|ml)$"),
):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    export_df = _prepare_export_df(s.current_df, mode)
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        export_df.to_excel(writer, index=False, sheet_name="CleanData")
    buf.seek(0)

    stem = Path(s.meta.get("filename", "dataset.csv")).stem
    out_name = f"{stem}_fresh_{mode}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
    )


@app.get("/api/sessions/{session_id}/export/json")
def export_json(
    session_id: str,
    mode: str = Query("analysis", pattern="^(analysis|ml)$"),
):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    export_df = _prepare_export_df(s.current_df, mode)
    json_str = export_df.to_json(orient="records", indent=2, date_format="iso")
    stem = Path(s.meta.get("filename", "dataset.csv")).stem
    out_name = f"{stem}_fresh_{mode}.json"
    return PlainTextResponse(
        content=json_str,
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
    )


@app.get("/api/sessions/{session_id}/export/report", response_class=HTMLResponse)
def export_report(session_id: str):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    orig = profile_dataframe(s.original_df)["overview"]
    cur = profile_dataframe(s.current_df)
    steps = [{"summary": st.summary} for st in s.steps]
    html_doc = generate_html_report(
        s.meta.get("filename", "dataset.csv"),
        s.meta,
        orig,
        cur,
        steps,
        s.current_df.head(10),
    )
    stem = Path(s.meta.get("filename", "dataset.csv")).stem
    return HTMLResponse(
        content=html_doc,
        headers={"Content-Disposition": f'attachment; filename="{stem}_audit_report.html"'},
    )


@app.get("/api/sessions/{session_id}/export/script", response_class=PlainTextResponse)
def export_script(
    session_id: str,
    mode: str = Query("analysis", pattern="^(analysis|ml)$"),
):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    script = generate_python_script(s.meta.get("filename", "dataset.csv"), s.steps, mode)
    return PlainTextResponse(
        content=script,
        headers={"Content-Disposition": 'attachment; filename="clean_pipeline.py"'},
    )


@app.get("/api/sessions/{session_id}/export/notebook")
def export_notebook(
    session_id: str,
    mode: str = Query("analysis", pattern="^(analysis|ml)$"),
):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    nb_json = generate_jupyter_notebook(s.meta.get("filename", "dataset.csv"), s.steps, mode)
    return PlainTextResponse(
        content=nb_json,
        media_type="application/x-ipynb+json",
        headers={"Content-Disposition": 'attachment; filename="clean_pipeline.ipynb"'},
    )


@app.get("/api/sessions/{session_id}/export/pipeline")
def export_pipeline_json(session_id: str):
    try:
        s = store.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))

    import json
    payload = json.dumps(
        [{"action": st.action, "params": st.params, "summary": st.summary} for st in s.steps],
        indent=2,
    )
    return PlainTextResponse(
        content=payload,
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="pipeline.json"'},
    )


@app.post("/api/sessions/{session_id}/import/pipeline")
def import_pipeline_json(session_id: str, req: PipelineImportRequest) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        for st in req.steps:
            new_df, summary = apply_cleaning_action(s.current_df, st["action"], st.get("params", {}))
            s.push_state(new_df, st["action"], st.get("params", {}), summary)
        return _build_session_response(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to replay pipeline: {exc}")


@app.post("/api/sessions/{session_id}/validate")
def validate_data(session_id: str, req: ValidationRulesRequest) -> Dict[str, Any]:
    try:
        s = store.get(session_id)
        return {"results": evaluate_validation_rules(s.current_df, req.rules)}
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
