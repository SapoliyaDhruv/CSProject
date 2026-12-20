import html
from datetime import datetime
from typing import Any, Dict


def generate_executive_report(
    filename: str,
    insights: Dict[str, Any],
    segments: Dict[str, Any],
) -> str:
    """Generate a standalone, print-ready Executive Insights HTML Report."""
    generated_at = datetime.now().strftime("%Y-%m-%d %H:%M")
    metrics = insights.get("model_metrics")
    metrics_html = (
        f"<div class='card'><div class='label'>{html.escape(metrics['score_label'])}</div>"
        f"<div class='val'>{metrics['score_pct']}%</div>"
        f"<div class='sub'>Confidence: {html.escape(metrics['confidence'])}</div></div>"
        if metrics
        else ""
    )

    conclusions_html = "".join(
        f"<li><strong>{html.escape(c['title'])}:</strong> {html.escape(c['detail'])}</li>"
        for c in insights.get("conclusions", [])
    ) or "<li>No conclusions generated.</li>"

    driver_rows = "".join(
        f"<tr><td><strong>{html.escape(d['feature'])}</strong></td>"
        f"<td class='mono'>{d['importance_pct']}%</td>"
        f"<td>{html.escape(d['direction'])}</td>"
        f"<td class='mono'>{d.get('p_value') if d.get('p_value') is not None else '-'}</td>"
        f"<td>{'Significant (p < 0.05)' if d.get('is_significant') else 'Exploratory'}</td></tr>"
        for d in insights.get("drivers", [])
    )

    seg_rows = "".join(
        f"<tr><td><strong>Group {p['segment']}</strong></td>"
        f"<td>{html.escape(p['label'])}</td>"
        f"<td class='mono'>{p['count']} ({p['pct']}%)</td></tr>"
        for p in segments.get("profiles", [])
    )

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>InsightForge DA — Executive Report ({html.escape(filename)})</title>
<style>
  body {{ font-family: "Segoe UI", system-ui, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 32px; }}
  .wrap {{ max-width: 960px; margin: 0 auto; }}
  .top {{ display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }}
  h1 {{ margin: 0 0 6px; font-size: 26px; color: #10b981; }}
  h2 {{ margin: 26px 0 10px; font-size: 17px; color: #38bdf8; }}
  .muted {{ color: #94a3b8; font-size: 13px; }}
  .btn {{ background: #10b981; color: #0f172a; border: none; border-radius: 8px; padding: 10px 16px; font-weight: 700; cursor: pointer; }}
  .grid {{ display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 20px; }}
  .card {{ background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; }}
  .card .label {{ font-size: 12px; color: #94a3b8; }}
  .card .val {{ font-size: 24px; font-weight: 700; margin-top: 6px; color: #10b981; }}
  .card .sub {{ font-size: 12px; color: #94a3b8; margin-top: 4px; }}
  ul, table {{ background: #1e293b; border: 1px solid #334155; border-radius: 10px; width: 100%; border-collapse: collapse; margin-bottom: 20px; }}
  ul {{ padding: 16px 28px; line-height: 1.7; font-size: 13px; box-sizing: border-box; }}
  th, td {{ padding: 10px 12px; border-bottom: 1px solid #334155; text-align: left; font-size: 13px; }}
  th {{ background: #0f172a; color: #94a3b8; }}
  .mono {{ font-family: "Cascadia Mono", Consolas, monospace; }}
  @media print {{
    body {{ background: #fff; color: #111827; padding: 16px; }}
    .btn {{ display: none; }}
    .card, ul, table {{ background: #fff; border-color: #cbd5e1; color: #111827; }}
    th {{ background: #f1f5f9; color: #111827; }}
    h1, h2, .card .val {{ color: #0f172a; }}
  }}
</style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div>
        <h1>InsightForge DA — Executive Insights Report</h1>
        <div class="muted">Dataset: <strong>{html.escape(filename)}</strong> &bull; Target: <strong>{html.escape(str(insights.get('target_column') or 'N/A'))}</strong> &bull; Generated: {generated_at}</div>
      </div>
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="grid">
      <div class="card"><div class="label">Key Conclusions</div><div class="val">{len(insights.get('conclusions', []))}</div><div class="sub">Statistically backed findings</div></div>
      <div class="card"><div class="label">Optimal Segments</div><div class="val">{segments.get('optimal_k', 0)}</div><div class="sub">Best Silhouette separation</div></div>
      {metrics_html}
    </div>

    <h2>Executive Conclusions</h2>
    <ul>{conclusions_html}</ul>

    <h2>Key Drivers &amp; Statistical Significance</h2>
    <table>
      <thead><tr><th>Feature</th><th>Influence</th><th>Direction</th><th>p-value</th><th>Significance</th></tr></thead>
      <tbody>{driver_rows}</tbody>
    </table>

    <h2>Discovered Segments</h2>
    <table>
      <thead><tr><th>Segment</th><th>Profile</th><th>Size</th></tr></thead>
      <tbody>{seg_rows}</tbody>
    </table>
  </div>
</body>
</html>"""
