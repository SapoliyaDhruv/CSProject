from pathlib import Path
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)
SAMPLE_DIR = Path(__file__).resolve().parents[2] / "sample_data"


def test_demo_join_nl_and_safety():
    res = client.post("/api/demo")
    assert res.status_code == 200
    data = res.json()
    sid = data["session_id"]
    table_names = [t["name"] for t in data["schema"]["tables"]]
    assert {"orders", "customers", "products"}.issubset(set(table_names))
    assert len(data["schema"]["relationships"]) >= 2

    # Multi-table JOIN query
    q_res = client.post(
        f"/api/sessions/{sid}/query",
        json={
            "sql": "SELECT c.region, ROUND(SUM(o.revenue), 2) AS total_rev FROM orders o JOIN customers c ON o.customer_id = c.customer_id GROUP BY c.region ORDER BY total_rev DESC"
        },
    )
    assert q_res.status_code == 200
    assert q_res.json()["row_count"] >= 3
    assert q_res.json()["chart_hint"]["can_chart"] is True

    # Safety check: block DROP TABLE
    bad_res = client.post(f"/api/sessions/{sid}/query", json={"sql": "DROP TABLE orders"})
    assert bad_res.status_code == 400

    # NL-to-SQL with auto-JOIN
    nl_res = client.post(
        f"/api/sessions/{sid}/nl-to-sql",
        json={"question": "top 3 regions by total revenue"},
    )
    assert nl_res.status_code == 200
    assert "JOIN customers" in nl_res.json()["result"]["sql"]
    assert nl_res.json()["result"]["row_count"] == 3

    # Export CSV & Excel
    csv_res = client.post(f"/api/sessions/{sid}/export/csv", json={"sql": "SELECT * FROM orders"})
    assert csv_res.status_code == 200
    assert "order_id" in csv_res.text

    xlsx_res = client.post(f"/api/sessions/{sid}/export/excel", json={"sql": "SELECT * FROM orders"})
    assert xlsx_res.status_code == 200
    assert len(xlsx_res.content) > 100

    # Table profiling
    prof_res = client.get(f"/api/sessions/{sid}/profile/orders")
    assert prof_res.status_code == 200
    assert prof_res.json()["rows"] == 18

    # Explain SQL
    exp_res = client.post(
        f"/api/sessions/{sid}/explain-sql",
        json={"sql": "SELECT c.region, SUM(o.revenue) FROM orders o JOIN customers c ON o.customer_id = c.customer_id GROUP BY c.region"},
    )
    assert exp_res.status_code == 200
    assert "orders" in exp_res.json()["explanation"]

    # Better error message ("Did you mean...?")
    typo_res = client.post(f"/api/sessions/{sid}/query", json={"sql": "SELECT revenu FROM orders"})
    assert typo_res.status_code == 400
    assert "revenue" in typo_res.json()["detail"]
