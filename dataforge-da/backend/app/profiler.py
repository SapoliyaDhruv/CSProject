import re
from typing import Any, Dict, List

import numpy as np
import pandas as pd


CURRENCY_RE = re.compile(r"^\s*[$€£¥₹]?\s*-?\d{1,3}(,\d{3})*(\.\d+)?\s*$")
PERCENT_RE = re.compile(r"^\s*-?\d+(\.\d+)?\s*%\s*$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^\+?[\d\-\s\(\)]{7,16}$")


def _infer_column_kind(series: pd.Series) -> str:
    """Infer semantic kind of a pandas Series for DA profiling."""
    if pd.api.types.is_bool_dtype(series):
        return "boolean"
    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime"
    if pd.api.types.is_numeric_dtype(series):
        return "numeric"

    non_null = series.dropna().astype(str).str.strip()
    if len(non_null) == 0:
        return "categorical"

    sample = non_null.head(50)
    if sample.apply(lambda x: bool(CURRENCY_RE.match(x))).mean() > 0.7:
        return "currency_string"
    if sample.apply(lambda x: bool(PERCENT_RE.match(x))).mean() > 0.7:
        return "percent_string"

    try:
        parsed = pd.to_datetime(sample, errors="coerce", format="mixed")
        if parsed.notna().mean() > 0.8:
            return "datetime_string"
    except Exception:
        pass

    return "categorical"


def _detect_pii(col_name: str, series: pd.Series) -> str | None:
    low = col_name.lower()
    non_null = series.dropna().astype(str).str.strip().head(30)
    if len(non_null) == 0:
        return None
    if "email" in low or non_null.apply(lambda x: bool(EMAIL_RE.match(x))).mean() > 0.6:
        return "email"
    if "phone" in low or "mobile" in low or non_null.apply(lambda x: bool(PHONE_RE.match(x))).mean() > 0.7:
        return "phone"
    return None


def _has_whitespace_issues(series: pd.Series) -> bool:
    if not (pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series)):
        return False
    non_null = series.dropna().astype(str)
    if len(non_null) == 0:
        return False
    return bool((non_null != non_null.str.strip()).any())


def _iqr_outlier_count(series: pd.Series) -> int:
    clean = pd.to_numeric(series, errors="coerce").dropna()
    if len(clean) < 4:
        return 0
    q1 = clean.quantile(0.25)
    q3 = clean.quantile(0.75)
    iqr = q3 - q1
    if iqr == 0:
        return 0
    lower = q1 - 1.5 * iqr
    upper = q3 + 1.5 * iqr
    return int(((clean < lower) | (clean > upper)).sum())


def profile_dataframe(df: pd.DataFrame) -> Dict[str, Any]:
    """Compute comprehensive data health metrics, per-column deep stats, suggestions, and chart data."""
    n_rows, n_cols = df.shape
    total_cells = max(n_rows * n_cols, 1)
    total_missing = int(df.isna().sum().sum())
    missing_pct = round((total_missing / total_cells) * 100, 2)
    duplicate_rows = int(df.duplicated().sum())
    duplicate_pct = round((duplicate_rows / max(n_rows, 1)) * 100, 2)
    memory_kb = round(df.memory_usage(deep=True).sum() / 1024, 2)

    columns_audit: List[Dict[str, Any]] = []
    numeric_cols: List[str] = []
    categorical_cols: List[str] = []
    datetime_cols: List[str] = []
    suggestions: List[Dict[str, Any]] = []

    type_issue_cols = 0
    constant_cols = 0
    outlier_cells = 0

    for col in df.columns:
        s = df[col]
        kind = _infer_column_kind(s)
        pii_type = _detect_pii(str(col), s)
        m_count = int(s.isna().sum())
        m_pct = round((m_count / max(n_rows, 1)) * 100, 2)
        u_count = int(s.nunique(dropna=True))
        is_const = u_count <= 1 and n_rows > 1
        ws_issue = _has_whitespace_issues(s)

        if is_const:
            constant_cols += 1
        if kind in ("currency_string", "percent_string", "datetime_string") or ws_issue:
            type_issue_cols += 1

        vc = s.dropna().astype(str).value_counts().head(5)
        top_values = [{"value": k, "count": int(v)} for k, v in vc.items()]

        col_info: Dict[str, Any] = {
            "name": str(col),
            "dtype": str(s.dtype),
            "inferred_kind": kind,
            "pii_type": pii_type,
            "missing_count": m_count,
            "missing_pct": m_pct,
            "unique_count": u_count,
            "is_constant": is_const,
            "has_whitespace_issues": ws_issue,
            "top_values": top_values,
            "sample_values": [
                None if pd.isna(v) else str(v) for v in s.head(5).tolist()
            ],
        }

        if kind == "numeric":
            numeric_cols.append(str(col))
            clean_num = pd.to_numeric(s, errors="coerce").dropna()
            outliers = _iqr_outlier_count(s)
            outlier_cells += outliers
            if len(clean_num) > 0:
                skew_val = round(float(clean_num.skew()), 2) if len(clean_num) > 2 else 0.0
                kurt_val = round(float(clean_num.kurtosis()), 2) if len(clean_num) > 3 else 0.0
                col_info.update({
                    "min": round(float(clean_num.min()), 4),
                    "q1": round(float(clean_num.quantile(0.25)), 4),
                    "median": round(float(clean_num.median()), 4),
                    "q3": round(float(clean_num.quantile(0.75)), 4),
                    "max": round(float(clean_num.max()), 4),
                    "mean": round(float(clean_num.mean()), 4),
                    "std": round(float(clean_num.std()), 4) if len(clean_num) > 1 else 0.0,
                    "skewness": skew_val if not np.isnan(skew_val) else 0.0,
                    "kurtosis": kurt_val if not np.isnan(kurt_val) else 0.0,
                    "outlier_count": outliers,
                })
        elif kind == "datetime":
            datetime_cols.append(str(col))
        else:
            categorical_cols.append(str(col))

        # Smart cleaning suggestions per column
        if m_pct >= 50:
            suggestions.append({
                "id": f"drop_null_{col}",
                "title": f"Column '{col}' is {m_pct}% empty",
                "description": "Drop this mostly-empty column to keep your dataset clean.",
                "action": "drop_columns",
                "params": {"columns": [str(col)]},
                "cta": "Drop column",
            })
        elif m_count > 0:
            suggestions.append({
                "id": f"impute_{col}",
                "title": f"Column '{col}' has {m_count} empty cells",
                "description": "Fill missing values automatically using smart fill.",
                "action": "impute_missing",
                "params": {"strategy": "auto", "columns": [str(col)]},
                "cta": "Fill empty cells",
            })
        if kind in ("currency_string", "percent_string"):
            suggestions.append({
                "id": f"num_{col}",
                "title": f"'{col}' contains currency/% text",
                "description": "Convert formatted text into real numbers for math and charts.",
                "action": "parse_numeric_strings",
                "params": {"columns": [str(col)]},
                "cta": "Convert to number",
            })
        if kind == "datetime_string":
            suggestions.append({
                "id": f"date_{col}",
                "title": f"'{col}' looks like an unparsed date",
                "description": "Standardize date formats into a proper datetime column.",
                "action": "parse_dates",
                "params": {"columns": [str(col)], "extract_features": False},
                "cta": "Parse dates",
            })
        if ws_issue:
            suggestions.append({
                "id": f"trim_{col}",
                "title": f"'{col}' has extra leading/trailing spaces",
                "description": "Trim extra spaces so identical categories match cleanly.",
                "action": "trim_whitespace",
                "params": {"columns": [str(col)]},
                "cta": "Trim spaces",
            })
        if pii_type:
            suggestions.append({
                "id": f"pii_{col}",
                "title": f"Detected {pii_type} PII in '{col}'",
                "description": f"Mask sensitive {pii_type} values before sharing.",
                "action": "mask_pii",
                "params": {"columns": [str(col)]},
                "cta": "Mask PII",
            })

        columns_audit.append(col_info)

    if duplicate_rows > 0:
        suggestions.insert(0, {
            "id": "dedup_all",
            "title": f"Found {duplicate_rows} duplicate row(s)",
            "description": "Remove exact duplicate rows to avoid double-counting.",
            "action": "remove_duplicates",
            "params": {"keep": "first"},
            "cta": "Remove duplicates",
        })

    # Quality Score (0-100)
    completeness_score = 40.0 * (1.0 - (total_missing / total_cells))
    uniqueness_score = 25.0 * (1.0 - (duplicate_rows / max(n_rows, 1)))
    type_consistency_score = 20.0 * (1.0 - min(type_issue_cols / max(n_cols, 1), 1.0))
    outlier_ratio = outlier_cells / max(n_rows * max(len(numeric_cols), 1), 1)
    const_penalty = min(constant_cols / max(n_cols, 1), 1.0) * 5.0
    health_score = max(0.0, 15.0 * (1.0 - min(outlier_ratio * 3, 1.0)) - const_penalty)
    quality_score = round(
        min(100.0, max(0.0, completeness_score + uniqueness_score + type_consistency_score + health_score)),
        1,
    )

    # Plain-English AI-style summary
    summary_parts = [f"Dataset has {n_rows:,} rows and {n_cols} columns ({len(numeric_cols)} numeric, {len(categorical_cols)} text)."]
    if total_missing > 0:
        summary_parts.append(f"{missing_pct}% of all cells are empty ({total_missing} values).")
    else:
        summary_parts.append("Zero empty cells remain.")
    if duplicate_rows > 0:
        summary_parts.append(f"{duplicate_rows} duplicate row(s) detected.")
    skewed = [c["name"] for c in columns_audit if abs(c.get("skewness", 0)) >= 1.5]
    if skewed:
        summary_parts.append(f"Highly skewed numeric column(s): {', '.join(skewed[:3])}.")

    missing_by_column = [
        {"column": c["name"], "missing_count": c["missing_count"], "missing_pct": c["missing_pct"]}
        for c in columns_audit
        if c["missing_count"] > 0
    ]

    # Missing-value matrix (first 25 rows x up to 12 columns)
    matrix_cols = [str(c) for c in df.columns[:12]]
    missing_matrix = {
        "columns": matrix_cols,
        "rows": [
            [bool(pd.isna(df.iloc[r][c])) for c in matrix_cols]
            for r in range(min(25, n_rows))
        ],
    }

    numeric_distributions = []
    for col in numeric_cols[:6]:
        vals = pd.to_numeric(df[col], errors="coerce").dropna()
        if len(vals) == 0:
            continue
        counts, bin_edges = np.histogram(vals, bins=min(10, max(len(vals.unique()), 1)))
        bins = [
            {
                "range": f"{round(float(bin_edges[i]), 2)}–{round(float(bin_edges[i + 1]), 2)}",
                "count": int(counts[i]),
            }
            for i in range(len(counts))
        ]
        numeric_distributions.append({"column": col, "bins": bins})

    categorical_distributions = []
    for col in categorical_cols[:4]:
        vc_cat = df[col].dropna().astype(str).value_counts().head(6)
        categorical_distributions.append({
            "column": col,
            "top_values": [{"value": k, "count": int(v)} for k, v in vc_cat.items()],
        })

    corr_cols = numeric_cols[:10]
    correlation_matrix = {"columns": [], "matrix": []}
    if len(corr_cols) >= 2:
        corr_df = df[corr_cols].apply(pd.to_numeric, errors="coerce").corr().fillna(0.0)
        correlation_matrix = {
            "columns": corr_cols,
            "matrix": [[round(float(val), 3) for val in row] for row in corr_df.values],
        }

    outlier_ranges = [
        {
            "column": c["name"],
            "min": c["min"],
            "q1": c["q1"],
            "median": c["median"],
            "q3": c["q3"],
            "max": c["max"],
            "outlier_count": c.get("outlier_count", 0),
        }
        for c in columns_audit
        if c.get("min") is not None
    ]

    # Sampled rows for custom chart builder (up to 150 rows)
    chart_sample = []
    for _, row in df.head(150).iterrows():
        rec = {}
        for col in df.columns[:12]:
            val = row[col]
            if pd.isna(val):
                rec[str(col)] = None
            elif isinstance(val, (int, float, np.integer, np.floating)):
                rec[str(col)] = round(float(val), 4)
            else:
                rec[str(col)] = str(val)
        chart_sample.append(rec)

    scatter_sample = []
    if len(numeric_cols) >= 2:
        num_df = df[numeric_cols[:8]].apply(pd.to_numeric, errors="coerce").dropna().head(200)
        scatter_sample = [
            {col: round(float(row[col]), 4) for col in num_df.columns}
            for _, row in num_df.iterrows()
        ]

    return {
        "overview": {
            "rows": int(n_rows),
            "columns": int(n_cols),
            "duplicate_rows": duplicate_rows,
            "duplicate_pct": duplicate_pct,
            "total_missing": total_missing,
            "missing_pct": missing_pct,
            "memory_kb": memory_kb,
            "numeric_count": len(numeric_cols),
            "categorical_count": len(categorical_cols),
            "datetime_count": len(datetime_cols),
            "quality_score": quality_score,
        },
        "ai_summary": " ".join(summary_parts),
        "suggestions": suggestions[:8],
        "columns_audit": columns_audit,
        "visuals": {
            "missing_by_column": missing_by_column,
            "missing_matrix": missing_matrix,
            "numeric_distributions": numeric_distributions,
            "categorical_distributions": categorical_distributions,
            "correlation_matrix": correlation_matrix,
            "outlier_ranges": outlier_ranges,
            "scatter_columns": numeric_cols[:8] if len(numeric_cols) >= 2 else [],
            "scatter_sample": scatter_sample,
            "all_columns": [str(c) for c in df.columns[:12]],
            "chart_sample": chart_sample,
        },
    }
