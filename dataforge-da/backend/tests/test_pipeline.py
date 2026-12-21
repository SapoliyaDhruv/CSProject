from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)
SAMPLE_CSV = Path(__file__).resolve().parents[2] / "sample_data" / "messy_sales.csv"


def test_health():
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_upload_auto_clean_undo_and_export():
    with open(SAMPLE_CSV, "rb") as f:
        res = client.post("/api/upload", files={"file": ("messy_sales.csv", f, "text/csv")})
    assert res.status_code == 200
    data = res.json()
    sid = data["session_id"]

    orig_score = data["original_overview"]["quality_score"]
    assert data["profile"]["overview"]["duplicate_rows"] >= 1

    # Preview
    prev = client.get(f"/api/sessions/{sid}/preview?page=1&page_size=5")
    assert prev.status_code == 200
    assert len(prev.json()["rows"]) == 5

    # Auto-clean
    clean_res = client.post(f"/api/sessions/{sid}/auto-clean")
    assert clean_res.status_code == 200
    cleaned = clean_res.json()
    new_score = cleaned["profile"]["overview"]["quality_score"]
    assert new_score > orig_score
    assert cleaned["profile"]["overview"]["duplicate_rows"] == 0
    assert cleaned["profile"]["overview"]["total_missing"] == 0
    assert cleaned["can_undo"] is True

    # Export Analysis-Ready CSV
    csv_res = client.get(f"/api/sessions/{sid}/export/csv?mode=analysis")
    assert csv_res.status_code == 200
    assert "order_id" in csv_res.text

    # Export ML-Ready CSV
    ml_res = client.get(f"/api/sessions/{sid}/export/csv?mode=ml")
    assert ml_res.status_code == 200
    assert len(ml_res.text) > 0

    # Export Python Script
    py_res = client.get(f"/api/sessions/{sid}/export/script?mode=analysis")
    assert py_res.status_code == 200
    assert "pd.read_csv" in py_res.text

    # Undo
    undo_res = client.post(f"/api/sessions/{sid}/undo")
    assert undo_res.status_code == 200

    # Reset
    reset_res = client.post(f"/api/sessions/{sid}/reset")
    assert reset_res.status_code == 200
    assert reset_res.json()["profile"]["overview"]["quality_score"] == orig_score


def test_nl_formula_split_presets_and_multi_exports():
    with open(SAMPLE_CSV, "rb") as f:
        res = client.post("/api/upload", files={"file": ("messy_sales.csv", f, "text/csv")})
    assert res.status_code == 200
    sid = res.json()["session_id"]

    # Natural-language clean
    nl_res = client.post(
        f"/api/sessions/{sid}/nl-clean",
        json={"instruction": "clean column names, remove duplicates, and convert currency to numbers"},
    )
    assert nl_res.status_code == 200
    assert nl_res.json()["profile"]["overview"]["duplicate_rows"] == 0

    # Formula column
    f_res = client.post(
        f"/api/sessions/{sid}/clean",
        json={"action": "add_formula_column", "params": {"name": "est_total", "expression": "revenue * quantity"}},
    )
    assert f_res.status_code == 200

    # Split column
    s_res = client.post(
        f"/api/sessions/{sid}/clean",
        json={
            "action": "split_column",
            "params": {"column": "customer_name", "delimiter": " ", "new_columns": ["first_name", "last_name"]},
        },
    )
    assert s_res.status_code == 200

    # Save & apply preset
    save_res = client.post(f"/api/sessions/{sid}/save-preset", json={"name": "test_sales_preset"})
    assert save_res.status_code == 200

    # Excel, JSON, HTML Report exports
    xlsx_res = client.get(f"/api/sessions/{sid}/export/excel?mode=analysis")
    assert xlsx_res.status_code == 200
    assert len(xlsx_res.content) > 100

    json_res = client.get(f"/api/sessions/{sid}/export/json?mode=analysis")
    assert json_res.status_code == 200
    assert "est_total" in json_res.text

    rep_res = client.get(f"/api/sessions/{sid}/export/report")
    assert rep_res.status_code == 200
    assert "DataForge DA" in rep_res.text

    # Validation rules
    val_res = client.post(
        f"/api/sessions/{sid}/validate",
        json={"rules": [{"column": "quantity", "rule_type": "range", "min": 1, "max": 100}]},
    )
    assert val_res.status_code == 200
    assert len(val_res.json()["results"]) == 1

    # Jupyter notebook & pipeline JSON exports
    nb_res = client.get(f"/api/sessions/{sid}/export/notebook?mode=analysis")
    assert nb_res.status_code == 200
    assert "nbformat" in nb_res.text

    pipe_res = client.get(f"/api/sessions/{sid}/export/pipeline")
    assert pipe_res.status_code == 200
    assert "add_formula_column" in pipe_res.text
