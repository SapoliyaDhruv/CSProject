from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)
SALES_CSV = Path(__file__).resolve().parents[2] / "sample_data" / "clean_sales_analytics.csv"
CHURN_CSV = Path(__file__).resolve().parents[2] / "sample_data" / "clean_customer_churn.csv"


def test_insights_segments_and_what_if_sales():
    with open(SALES_CSV, "rb") as f:
        res = client.post("/api/upload", files={"file": ("clean_sales_analytics.csv", f, "text/csv")})
    assert res.status_code == 200
    data = res.json()
    sid = data["session_id"]

    assert data["insights"]["target_column"] == "revenue"
    assert len(data["insights"]["conclusions"]) >= 2
    assert len(data["insights"]["drivers"]) >= 2
    assert len(data["insights"]["leaderboard"]) >= 2
    assert len(data["segments"]["profiles"]) == 3

    # Re-cluster with k=4
    seg_res = client.get(f"/api/sessions/{sid}/segments?k=4")
    assert seg_res.status_code == 200
    assert len(seg_res.json()["profiles"]) == 4

    # What-If prediction + explanations + interval
    sim_res = client.post(
        f"/api/sessions/{sid}/what-if",
        json={"target_column": "revenue", "inputs": {"quantity": 6, "unit_price": 500}},
    )
    assert sim_res.status_code == 200
    assert sim_res.json()["prediction"] > 0
    assert "lower_bound" in sim_res.json()
    assert "explanations" in sim_res.json()

    # Goal-Seek counterfactual
    gs_res = client.post(
        f"/api/sessions/{sid}/goal-seek",
        json={"target_column": "revenue", "inputs": {"quantity": 2, "unit_price": 200}, "desired_target": 2500},
    )
    assert gs_res.status_code == 200
    assert len(gs_res.json()["changes"]) >= 1

    # Batch scoring
    with open(SALES_CSV, "rb") as bf:
        batch_res = client.post(
            f"/api/sessions/{sid}/batch-predict?target=revenue",
            files={"file": ("clean_sales_analytics.csv", bf, "text/csv")},
        )
    assert batch_res.status_code == 200
    assert "predicted_revenue" in batch_res.text

    # Ask Your Data Q&A
    ask_res = client.post(
        f"/api/sessions/{sid}/ask",
        json={"question": "average revenue by region"},
    )
    assert ask_res.status_code == 200
    assert len(ask_res.json()["chart_data"]) >= 2

    # Executive HTML Report
    rep_res = client.get(f"/api/sessions/{sid}/export/report")
    assert rep_res.status_code == 200
    assert "InsightForge DA" in rep_res.text


def test_churn_binary_what_if():
    with open(CHURN_CSV, "rb") as f:
        res = client.post("/api/upload", files={"file": ("clean_customer_churn.csv", f, "text/csv")})
    assert res.status_code == 200
    sid = res.json()["session_id"]

    sim_res = client.post(
        f"/api/sessions/{sid}/what-if",
        json={"target_column": "churned", "inputs": {"tenure_months": 3, "support_tickets": 6}},
    )
    assert sim_res.status_code == 200
    assert sim_res.json()["is_probability"] is True
