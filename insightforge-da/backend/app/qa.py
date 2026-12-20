from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd


def _find_col(text: str, candidates: List[str]) -> Optional[str]:
    low = text.lower()
    for c in candidates:
        if c.lower() in low or c.lower().replace("_", " ") in low:
            return c
    return None


def answer_data_question(df: pd.DataFrame, question: str) -> Dict[str, Any]:
    """Answer plain-English analytical questions with a summary sentence and chart data."""
    q = question.strip()
    if not q:
        raise ValueError("Please enter a question about your data.")
    low = q.lower()

    num_cols = [str(c) for c in df.select_dtypes(include=[np.number]).columns]
    cat_cols = [str(c) for c in df.select_dtypes(include=["object", "string", "category"]).columns]

    agg_op = "mean"
    agg_word = "average"
    if any(w in low for w in ("total", "sum")):
        agg_op = "sum"
        agg_word = "total"
    elif any(w in low for w in ("max", "highest", "largest", "top", "most")):
        agg_op = "max"
        agg_word = "highest"
    elif any(w in low for w in ("min", "lowest", "smallest")):
        agg_op = "min"
        agg_word = "lowest"
    elif any(w in low for w in ("count", "how many")):
        agg_op = "count"
        agg_word = "count"

    metric_col = _find_col(low, num_cols)
    group_col = _find_col(low, cat_cols)

    # Grouped question: e.g. "average revenue by region" or "compare churned by tier"
    if group_col:
        if agg_op == "count" or not metric_col:
            grouped = df[group_col].value_counts()
            metric_label = "Row count"
            chart_data = [{"label": str(k), "value": int(v)} for k, v in grouped.head(10).items()]
            top_k = str(grouped.index[0])
            top_v = int(grouped.iloc[0])
            return {
                "answer": f"'{top_k}' has the most records with {top_v} rows.",
                "metric_label": metric_label,
                "chart_data": chart_data,
            }

        grouped = getattr(df.groupby(group_col)[metric_col], agg_op)().sort_values(ascending=False)
        chart_data = [
            {"label": str(k), "value": round(float(v), 2)}
            for k, v in grouped.head(10).items()
            if not pd.isna(v)
        ]
        if not chart_data:
            raise ValueError("No valid data found for that grouping.")
        best = chart_data[0]
        worst = chart_data[-1]
        return {
            "answer": f"Across {group_col}, {best['label']} has the highest {agg_word} {metric_col} ({best['value']}), while {worst['label']} has the lowest ({worst['value']}).",
            "metric_label": f"{agg_word.title()} {metric_col}",
            "chart_data": chart_data,
        }

    # Single metric question: e.g. "average revenue" or "max age"
    if metric_col:
        s = pd.to_numeric(df[metric_col], errors="coerce").dropna()
        val = round(float(getattr(s, agg_op)()), 2)
        return {
            "answer": f"The {agg_word} {metric_col} across {len(s)} rows is {val} (min: {round(float(s.min()), 2)}, max: {round(float(s.max()), 2)}).",
            "metric_label": metric_col,
            "chart_data": [
                {"label": "Min", "value": round(float(s.min()), 2)},
                {"label": "Average", "value": round(float(s.mean()), 2)},
                {"label": "Median", "value": round(float(s.median()), 2)},
                {"label": "Max", "value": round(float(s.max()), 2)},
            ],
        }

    raise ValueError(
        f"Could not match a column in your question. Available columns: {', '.join(str(c) for c in df.columns[:8])}"
    )
