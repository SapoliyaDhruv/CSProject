import html
from datetime import datetime
from typing import Any, Dict, List

import pandas as pd


def generate_html_report(
    filename: str,
    meta: Dict[str, Any],
    original_overview: Dict[str, Any],
    current_profile: Dict[str, Any],
    steps: List[Dict[str, Any]],
    sample_df: pd.DataFrame,
) -> str:
    """Generate a rich, self-contained Before vs. After HTML Data Quality Audit Report."""
    cur = current_profile["overview"]
    cols = current_profile["columns_audit"]
    visuals = current_profile.get("visuals", {})
    generated_at = datetime.now().strftime("%Y-%m-%d %H:%M")

    score_delta = round(cur["quality_score"] - original_overview["quality_score"], 1)
    delta_sign = f"+{score_delta}" if score_delta > 0 else str(score_delta)
    rows_removed = original_overview["rows"] - cur["rows"]
    missing_fixed = original_overview["total_missing"] - cur["total_missing"]
    dups_fixed = original_overview["duplicate_rows"] - cur["duplicate_rows"]

    # Executive summary bullets
    highlights = [
        f"Data Health Score changed from <strong>{original_overview['quality_score']}</strong> to <strong>{cur['quality_score']} / 100</strong> ({delta_sign} pts).",
        f"Empty cells reduced from <strong>{original_overview['total_missing']}</strong> ({original_overview['missing_pct']}%) to <strong>{cur['total_missing']}</strong> ({cur['missing_pct']}%).",
        f"Duplicate rows reduced from <strong>{original_overview['duplicate_rows']}</strong> to <strong>{cur['duplicate_rows']}</strong>.",
    ]
    if rows_removed > 0:
        highlights.append(f"Removed <strong>{rows_removed}</strong> redundant or filtered row(s).")
    if missing_fixed > 0 or dups_fixed > 0:
        highlights.append("Dataset is cleaned and ready for reporting, BI dashboards, or modeling.")
    highlights_html = "".join(f"<li>{item}</li>" for item in highlights)

    # Cleaning steps
    step_rows = "".join(
        f"<li><strong>Step {i}:</strong> {html.escape(st['summary'])}</li>"
        for i, st in enumerate(steps, start=1)
    ) or "<li>No cleaning steps applied yet.</li>"

    # Column audit rows
    col_rows = "".join(
        f"""
        <tr>
          <td><strong>{html.escape(c['name'])}</strong></td>
          <td>{html.escape(c['inferred_kind'])}</td>
          <td>{c['missing_count']} ({c['missing_pct']}%)</td>
          <td>{c['unique_count']}</td>
          <td>
            <span class="badge {'badge-clean' if c['missing_count'] == 0 and not c['has_whitespace_issues'] and c['inferred_kind'] not in ('currency_string', 'percent_string', 'datetime_string') else 'badge-warn'}">
              {'Clean' if c['missing_count'] == 0 and not c['has_whitespace_issues'] and c['inferred_kind'] not in ('currency_string', 'percent_string', 'datetime_string') else 'Needs attention'}
            </span>
          </td>
        </tr>
        """
        for c in cols
    )

    # Numeric stats rows
    num_cols = [c for c in cols if c.get("mean") is not None]
    if num_cols:
        num_rows = "".join(
            f"""
            <tr>
              <td><strong>{html.escape(c['name'])}</strong></td>
              <td class="mono">{c.get('min', '-')}</td>
              <td class="mono">{c.get('median', '-')}</td>
              <td class="mono">{c.get('mean', '-')}</td>
              <td class="mono">{c.get('max', '-')}</td>
              <td class="mono">{c.get('std', '-')}</td>
              <td class="mono">{c.get('outlier_count', 0)}</td>
            </tr>
            """
            for c in num_cols
        )
        numeric_section = f"""
        <h2>Numeric Column Statistics</h2>
        <table>
          <thead>
            <tr>
              <th>Column</th>
              <th>Min</th>
              <th>Median</th>
              <th>Mean</th>
              <th>Max</th>
              <th>Std Dev</th>
              <th>Outliers</th>
            </tr>
          </thead>
          <tbody>{num_rows}</tbody>
        </table>
        """
    else:
        numeric_section = ""

    # Top correlations
    corr = visuals.get("correlation_matrix", {})
    corr_cols = corr.get("columns", [])
    corr_mat = corr.get("matrix", [])
    corr_pairs = []
    for i in range(len(corr_cols)):
        for j in range(i + 1, len(corr_cols)):
            val = corr_mat[i][j]
            corr_pairs.append((abs(val), val, corr_cols[i], corr_cols[j]))
    corr_pairs.sort(reverse=True)
    if corr_pairs:
        corr_items = "".join(
            f"<li><strong>{html.escape(c1)}</strong> &amp; <strong>{html.escape(c2)}</strong>: "
            f"<span class='mono'>{val:+.2f}</span> "
            f"({'strong' if abs_v >= 0.7 else 'moderate' if abs_v >= 0.4 else 'weak'} "
            f"{'positive' if val >= 0 else 'negative'} relationship)</li>"
            for abs_v, val, c1, c2 in corr_pairs[:5]
        )
        corr_section = f"<h2>Top Numeric Relationships</h2><ul>{corr_items}</ul>"
    else:
        corr_section = ""

    # Sample cleaned data preview (first 10 rows)
    preview_headers = "".join(f"<th>{html.escape(str(c))}</th>" for c in sample_df.columns)
    preview_rows = ""
    for _, row in sample_df.head(10).iterrows():
        cells = ""
        for c in sample_df.columns:
            v = row[c]
            txt = "<em>empty</em>" if pd.isna(v) else html.escape(str(v))
            cells += f"<td class='mono'>{txt}</td>"
        preview_rows += f"<tr>{cells}</tr>"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>DataForge DA Audit Report — {html.escape(filename)}</title>
<style>
  body {{ font-family: "Segoe UI", system-ui, sans-serif; background: #1a2332; color: #f1faee; margin: 0; padding: 32px; }}
  .wrap {{ max-width: 1020px; margin: 0 auto; }}
  .topbar {{ display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }}
  h1 {{ margin: 0 0 6px; font-size: 26px; }}
  h2 {{ margin: 28px 0 10px; font-size: 18px; color: #a8dadc; }}
  .muted {{ color: #a8dadc; font-size: 13px; }}
  .btn-print {{ background: #2d8b8b; color: #f1faee; border: none; border-radius: 8px; padding: 10px 16px; font-size: 13px; font-weight: 600; cursor: pointer; }}
  .grid {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 20px; }}
  .card {{ background: #222d3f; border: 1px solid #314159; border-radius: 10px; padding: 16px; }}
  .card .label {{ font-size: 12px; color: #a8dadc; }}
  .card .val {{ font-size: 24px; font-weight: 700; margin-top: 6px; }}
  .card .sub {{ font-size: 12px; color: #a8dadc; margin-top: 4px; }}
  .bar-bg {{ width: 100%; height: 8px; background: #151d29; border-radius: 999px; margin-top: 8px; overflow: hidden; }}
  .bar-fill {{ height: 100%; background: #2d8b8b; }}
  table {{ width: 100%; border-collapse: collapse; background: #222d3f; border: 1px solid #314159; border-radius: 10px; overflow: hidden; margin-bottom: 20px; }}
  th, td {{ padding: 10px 12px; border-bottom: 1px solid #314159; text-align: left; font-size: 12.5px; }}
  th {{ background: #151d29; color: #a8dadc; font-weight: 600; }}
  .mono {{ font-family: "Cascadia Mono", Consolas, monospace; font-size: 12px; }}
  .scroll {{ overflow-x: auto; }}
  ul {{ background: #222d3f; border: 1px solid #314159; border-radius: 10px; padding: 16px 28px; line-height: 1.75; font-size: 13px; }}
  .badge {{ padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 600; }}
  .badge-clean {{ background: rgba(74, 222, 128, 0.15); color: #4ade80; }}
  .badge-warn {{ background: rgba(251, 191, 36, 0.15); color: #fbbf24; }}
  @media print {{
    body {{ background: #ffffff; color: #111827; padding: 16px; }}
    .btn-print {{ display: none; }}
    .card, table, ul {{ background: #ffffff; border-color: #cbd5e1; color: #111827; }}
    th {{ background: #f1f5f9; color: #111827; }}
    h2, .muted, .card .label, .card .sub {{ color: #475569; }}
  }}
</style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <div>
        <h1>DataForge DA — Quality Audit Report</h1>
        <div class="muted">
          File: <strong>{html.escape(filename)}</strong> &bull;
          Format: {html.escape(str(meta.get('format', 'csv')).upper())} &bull;
          Encoding: {html.escape(str(meta.get('encoding', 'utf-8')))} &bull;
          Generated: {generated_at}
        </div>
      </div>
      <button class="btn-print" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="grid">
      <div class="card">
        <div class="label">Health Score</div>
        <div class="val">{cur['quality_score']} / 100</div>
        <div class="sub">Before: {original_overview['quality_score']} ({delta_sign})</div>
        <div class="bar-bg"><div class="bar-fill" style="width: {min(100, max(0, cur['quality_score']))}%"></div></div>
      </div>
      <div class="card">
        <div class="label">Rows &amp; Columns</div>
        <div class="val">{cur['rows']} &times; {cur['columns']}</div>
        <div class="sub">Before: {original_overview['rows']} &times; {original_overview['columns']}</div>
      </div>
      <div class="card">
        <div class="label">Empty Cells</div>
        <div class="val">{cur['missing_pct']}%</div>
        <div class="sub">Before: {original_overview['missing_pct']}% ({original_overview['total_missing']} cells)</div>
      </div>
      <div class="card">
        <div class="label">Duplicate Rows</div>
        <div class="val">{cur['duplicate_rows']}</div>
        <div class="sub">Before: {original_overview['duplicate_rows']}</div>
      </div>
    </div>

    <h2>Executive Summary</h2>
    <ul>{highlights_html}</ul>

    <h2>Cleaning Steps Applied ({len(steps)})</h2>
    <ul>{step_rows}</ul>

    <h2>Column Health Summary</h2>
    <div class="scroll">
      <table>
        <thead>
          <tr>
            <th>Column</th>
            <th>Detected Type</th>
            <th>Empty Cells</th>
            <th>Unique Values</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>{col_rows}</tbody>
      </table>
    </div>

    {numeric_section}
    {corr_section}

    <h2>Cleaned Data Preview (First 10 Rows)</h2>
    <div class="scroll">
      <table>
        <thead><tr>{preview_headers}</tr></thead>
        <tbody>{preview_rows}</tbody>
      </table>
    </div>
  </div>
</body>
</html>"""
