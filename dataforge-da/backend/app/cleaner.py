import re
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
from sklearn.impute import KNNImputer
from sklearn.preprocessing import MinMaxScaler, RobustScaler, StandardScaler

from app.profiler import CURRENCY_RE, PERCENT_RE, _infer_column_kind


def _to_snake_case(name: str) -> str:
    s = re.sub(r"[^\w\s]", "", str(name).strip())
    s = re.sub(r"[\s\-]+", "_", s)
    return s.lower().strip("_") or "col"


def apply_cleaning_action(
    df: pd.DataFrame, action: str, params: Dict[str, Any]
) -> Tuple[pd.DataFrame, str]:
    """Apply a single modular preprocessing action and return (new_df, human_summary)."""
    out = df.copy()

    if action == "standardize_columns":
        new_cols = [_to_snake_case(c) for c in out.columns]
        # Ensure uniqueness
        seen: Dict[str, int] = {}
        unique_cols = []
        for c in new_cols:
            if c in seen:
                seen[c] += 1
                unique_cols.append(f"{c}_{seen[c]}")
            else:
                seen[c] = 0
                unique_cols.append(c)
        out.columns = unique_cols
        return out, "Standardized all column names to snake_case"

    if action == "remove_duplicates":
        subset: Optional[List[str]] = params.get("subset") or None
        keep = params.get("keep", "first")
        before = len(out)
        out = out.drop_duplicates(subset=subset, keep=keep).reset_index(drop=True)
        removed = before - len(out)
        return out, f"Removed {removed} duplicate row(s)"

    if action == "drop_columns":
        cols: List[str] = params.get("columns", [])
        existing = [c for c in cols if c in out.columns]
        out = out.drop(columns=existing)
        return out, f"Dropped {len(existing)} column(s): {', '.join(existing)}"

    if action == "drop_high_missing_columns":
        threshold = float(params.get("threshold_pct", 50.0)) / 100.0
        missing_ratios = out.isna().mean()
        to_drop = missing_ratios[missing_ratios > threshold].index.tolist()
        out = out.drop(columns=to_drop)
        return out, f"Dropped {len(to_drop)} column(s) with >{threshold*100:.0f}% missing values"

    if action == "trim_whitespace":
        cols = params.get("columns") or out.select_dtypes(include=["object", "string"]).columns.tolist()
        count = 0
        for c in cols:
            if c in out.columns:
                mask = out[c].notna()
                out.loc[mask, c] = out.loc[mask, c].astype(str).str.strip()
                count += 1
        return out, f"Trimmed leading/trailing whitespace in {count} text column(s)"

    if action == "standardize_text_case":
        cols = params.get("columns") or []
        case = params.get("case", "title")  # lower, upper, title
        for c in cols:
            if c in out.columns:
                mask = out[c].notna()
                s = out.loc[mask, c].astype(str).str.strip()
                if case == "lower":
                    out.loc[mask, c] = s.str.lower()
                elif case == "upper":
                    out.loc[mask, c] = s.str.upper()
                else:
                    out.loc[mask, c] = s.str.title()
        return out, f"Standardized text casing ({case}) for {len(cols)} column(s)"

    if action == "parse_numeric_strings":
        cols = params.get("columns") or list(out.columns)
        converted = []
        for c in cols:
            if c not in out.columns or pd.api.types.is_numeric_dtype(out[c]):
                continue
            sample = out[c].dropna().astype(str).str.strip().head(50)
            if len(sample) == 0:
                continue
            is_curr = sample.apply(lambda x: bool(CURRENCY_RE.match(x))).mean() > 0.7
            is_pct = sample.apply(lambda x: bool(PERCENT_RE.match(x))).mean() > 0.7
            if is_curr or is_pct:
                cleaned = (
                    out[c]
                    .astype(str)
                    .str.replace(r"[$€£¥₹,%\s]", "", regex=True)
                )
                out[c] = pd.to_numeric(cleaned, errors="coerce")
                converted.append(c)
        return out, f"Parsed currency/percent strings to numeric in {len(converted)} column(s)"

    if action == "parse_dates":
        cols = params.get("columns") or [
            c for c in out.columns if _infer_column_kind(out[c]) == "datetime_string"
        ]
        extract_features = bool(params.get("extract_features", False))
        parsed_cols = []
        for c in cols:
            if c in out.columns:
                out[c] = pd.to_datetime(out[c], errors="coerce", format="mixed")
                parsed_cols.append(c)
                if extract_features:
                    out[f"{c}_year"] = out[c].dt.year
                    out[f"{c}_month"] = out[c].dt.month
                    out[f"{c}_day"] = out[c].dt.day
        return out, f"Parsed {len(parsed_cols)} date column(s)" + (" + extracted date parts" if extract_features else "")

    if action == "impute_missing":
        strategy = params.get("strategy", "auto")  # auto, mean, median, mode, ffill, bfill, constant, knn, drop_rows
        cols = params.get("columns") or list(out.columns)
        fill_value = params.get("fill_value", "Unknown")

        if strategy == "drop_rows":
            before = len(out)
            out = out.dropna(subset=[c for c in cols if c in out.columns]).reset_index(drop=True)
            return out, f"Dropped {before - len(out)} row(s) with missing values"

        if strategy == "knn":
            num_cols = [c for c in cols if c in out.columns and pd.api.types.is_numeric_dtype(out[c])]
            if num_cols:
                imputer = KNNImputer(n_neighbors=3)
                out[num_cols] = np.round(imputer.fit_transform(out[num_cols]), 4)
            return out, f"Imputed missing numeric values using KNN (k=3) on {len(num_cols)} column(s)"

        imputed = 0
        for c in cols:
            if c not in out.columns or out[c].isna().sum() == 0:
                continue
            is_num = pd.api.types.is_numeric_dtype(out[c])
            if strategy == "mean" and is_num:
                out[c] = out[c].fillna(round(float(out[c].mean()), 4))
            elif strategy == "median" and is_num:
                out[c] = out[c].fillna(round(float(out[c].median()), 4))
            elif strategy == "mode" or (strategy == "auto" and not is_num):
                mode_vals = out[c].mode(dropna=True)
                val = mode_vals.iloc[0] if len(mode_vals) > 0 else fill_value
                out[c] = out[c].fillna(val)
            elif strategy == "auto" and is_num:
                out[c] = out[c].fillna(round(float(out[c].median()), 4))
            elif strategy == "ffill":
                out[c] = out[c].ffill()
            elif strategy == "bfill":
                out[c] = out[c].bfill()
            elif strategy == "constant":
                out[c] = out[c].fillna(fill_value)
            imputed += 1
        return out, f"Imputed missing values ({strategy}) across {imputed} column(s)"

    if action == "handle_outliers":
        method = params.get("method", "iqr")  # iqr, zscore
        treatment = params.get("treatment", "cap")  # cap, remove
        cols = params.get("columns") or out.select_dtypes(include=[np.number]).columns.tolist()
        affected = 0
        for c in cols:
            if c not in out.columns or not pd.api.types.is_numeric_dtype(out[c]):
                continue
            s = out[c]
            if method == "zscore":
                std = s.std()
                if std == 0 or pd.isna(std):
                    continue
                lower = s.mean() - 3 * std
                upper = s.mean() + 3 * std
            else:
                q1, q3 = s.quantile(0.25), s.quantile(0.75)
                iqr = q3 - q1
                if iqr == 0:
                    continue
                lower, upper = q1 - 1.5 * iqr, q3 + 1.5 * iqr

            mask = (s < lower) | (s > upper)
            if mask.any():
                affected += int(mask.sum())
                if treatment == "remove":
                    out = out[~mask].reset_index(drop=True)
                else:
                    out[c] = s.clip(lower=lower, upper=upper)
        return out, f"Handled {affected} outlier cell(s) via {method.upper()} ({treatment})"

    if action == "encode_categorical":
        method = params.get("method", "onehot")  # onehot, label
        cols = params.get("columns") or out.select_dtypes(include=["object", "string", "category"]).columns.tolist()
        valid = [c for c in cols if c in out.columns]
        if not valid:
            return out, "No categorical columns selected for encoding"
        if method == "label":
            for c in valid:
                out[c] = out[c].astype("category").cat.codes
            return out, f"Label-encoded {len(valid)} column(s)"
        out = pd.get_dummies(out, columns=valid, drop_first=False, dtype=int)
        return out, f"One-Hot encoded {len(valid)} column(s)"

    if action == "scale_numeric":
        method = params.get("method", "standard")  # standard, minmax, robust
        cols = params.get("columns") or out.select_dtypes(include=[np.number]).columns.tolist()
        valid = [c for c in cols if c in out.columns]
        if not valid:
            return out, "No numeric columns available for scaling"
        scaler_map = {
            "standard": StandardScaler(),
            "minmax": MinMaxScaler(),
            "robust": RobustScaler(),
        }
        scaler = scaler_map.get(method, StandardScaler())
        non_null_mask = out[valid].notna().all(axis=1)
        if non_null_mask.any():
            out.loc[non_null_mask, valid] = np.round(
                scaler.fit_transform(out.loc[non_null_mask, valid]), 4
            )
        return out, f"Scaled {len(valid)} numeric column(s) using {method} scaler"

    if action == "add_formula_column":
        col_name = _to_snake_case(params.get("name", "calculated_col"))
        expr = str(params.get("expression", "")).strip()
        if not expr:
            raise ValueError("Formula expression cannot be empty.")
        if any(tok in expr for tok in ("__", "import", "exec", "eval", ";", "lambda")):
            raise ValueError("Unsupported characters in formula expression.")
        try:
            out[col_name] = out.eval(expr, engine="python")
        except Exception as exc:
            raise ValueError(f"Invalid formula '{expr}': {exc}")
        return out, f"Created calculated column '{col_name}' = {expr}"

    if action == "split_column":
        col = params.get("column", "")
        delim = params.get("delimiter", " ")
        new_cols = params.get("new_columns") or [f"{col}_part1", f"{col}_part2"]
        if col not in out.columns:
            raise ValueError(f"Column '{col}' not found.")
        split_df = out[col].astype(str).str.split(delim, n=len(new_cols) - 1, expand=True)
        for idx, nc in enumerate(new_cols):
            clean_nc = _to_snake_case(nc)
            out[clean_nc] = split_df[idx] if idx in split_df.columns else None
        return out, f"Split '{col}' by '{delim}' into {', '.join(_to_snake_case(c) for c in new_cols)}"

    if action == "filter_rows":
        col = params.get("column", "")
        op = params.get("operator", ">")
        val = params.get("value")
        keep = bool(params.get("keep", False))
        if col not in out.columns:
            raise ValueError(f"Column '{col}' not found.")
        series = out[col]
        try:
            num_val = float(val)
            series_cmp = pd.to_numeric(series, errors="coerce")
            cmp_val: Any = num_val
        except (TypeError, ValueError):
            series_cmp = series.astype(str).str.lower()
            cmp_val = str(val).lower()

        ops = {
            ">": series_cmp > cmp_val,
            ">=": series_cmp >= cmp_val,
            "<": series_cmp < cmp_val,
            "<=": series_cmp <= cmp_val,
            "==": series_cmp == cmp_val,
            "!=": series_cmp != cmp_val,
        }
        if op not in ops:
            raise ValueError(f"Unsupported operator '{op}'.")
        mask = ops[op].fillna(False)
        before = len(out)
        out = (out[mask] if keep else out[~mask]).reset_index(drop=True)
        changed = before - len(out)
        verb = "Kept matching rows" if keep else "Removed"
        return out, f"{verb} ({changed} row(s) removed where {col} {op} {val})"

    if action == "mask_pii":
        cols = params.get("columns") or []
        masked_cols = []
        for c in cols:
            if c not in out.columns:
                continue
            def _mask(v: Any) -> Any:
                if pd.isna(v):
                    return v
                s = str(v).strip()
                if "@" in s:
                    local, dom = s.split("@", 1)
                    return f"{local[:2]}***@{dom}"
                if len(s) > 4:
                    return "*" * (len(s) - 4) + s[-4:]
                return "****"
            out[c] = out[c].apply(_mask)
            masked_cols.append(c)
        return out, f"Masked sensitive PII values in {len(masked_cols)} column(s)"

    if action == "cast_type":
        col = params.get("column", "")
        target_type = params.get("target_type", "string")  # string, int, float, datetime, category
        if col not in out.columns:
            raise ValueError(f"Column '{col}' not found.")
        if target_type == "int":
            out[col] = pd.to_numeric(out[col], errors="coerce").round(0).astype("Int64")
        elif target_type == "float":
            out[col] = pd.to_numeric(out[col], errors="coerce")
        elif target_type == "datetime":
            out[col] = pd.to_datetime(out[col], errors="coerce", format="mixed")
        elif target_type == "category":
            out[col] = out[col].astype("category")
        else:
            out[col] = out[col].astype(str)
        return out, f"Converted '{col}' data type to {target_type}"

    raise ValueError(f"Unknown cleaning action: {action}")


def run_smart_auto_clean(df: pd.DataFrame) -> Tuple[pd.DataFrame, List[Tuple[str, Dict[str, Any], str]]]:
    """Run safe, analysis-ready best-practice cleaning steps automatically."""
    executed: List[Tuple[str, Dict[str, Any], str]] = []
    cur = df.copy()

    steps_to_run: List[Tuple[str, Dict[str, Any]]] = [
        ("standardize_columns", {}),
        ("trim_whitespace", {}),
        ("parse_numeric_strings", {}),
        ("parse_dates", {"extract_features": False}),
        ("remove_duplicates", {"keep": "first"}),
        ("drop_high_missing_columns", {"threshold_pct": 60.0}),
        ("impute_missing", {"strategy": "auto"}),
        ("handle_outliers", {"method": "iqr", "treatment": "cap"}),
    ]

    for action, params in steps_to_run:
        cur, summary = apply_cleaning_action(cur, action, params)
        executed.append((action, params, summary))

    return cur, executed
