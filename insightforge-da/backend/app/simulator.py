from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor

from app.insights import _is_id_column
from app.modeling import benchmark_models


def get_simulator_schema(df: pd.DataFrame, target_col: str) -> Dict[str, Any]:
    """Return interactive input controls (sliders/dropdowns) for predicting target_col."""
    if target_col not in df.columns:
        raise ValueError(f"Target column '{target_col}' not found.")

    features: List[Dict[str, Any]] = []
    for c in df.columns:
        col = str(c)
        if col == target_col or _is_id_column(col, df[c]):
            continue
        s = df[c]
        if pd.api.types.is_numeric_dtype(s):
            clean = s.dropna()
            if len(clean) == 0:
                continue
            features.append({
                "name": col,
                "kind": "numeric",
                "min": round(float(clean.min()), 2),
                "max": round(float(clean.max()), 2),
                "default": round(float(clean.median()), 2),
            })
        elif 2 <= s.nunique(dropna=True) <= 20:
            opts = [str(v) for v in s.dropna().unique().tolist()]
            mode_val = str(s.mode().iloc[0]) if len(s.mode()) > 0 else opts[0]
            features.append({
                "name": col,
                "kind": "categorical",
                "options": opts,
                "default": mode_val,
            })

    target_mean = round(float(pd.to_numeric(df[target_col], errors="coerce").mean()), 2)
    return {
        "target_column": target_col,
        "baseline_avg": target_mean,
        "features": features,
    }


def _prepare_rows(
    df: pd.DataFrame, schema: Dict[str, Any], rows: List[Dict[str, Any]]
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.Series, bool]:
    feat_names = [f["name"] for f in schema["features"]]
    target_col = schema["target_column"]
    y = pd.to_numeric(df[target_col], errors="coerce").fillna(0)
    X_raw = df[feat_names].copy()

    norm_rows: List[Dict[str, Any]] = []
    for r in rows:
        nr: Dict[str, Any] = {}
        for f in schema["features"]:
            fn = f["name"]
            val = r.get(fn, f["default"])
            if f["kind"] == "numeric":
                nr[fn] = float(val)
                X_raw[fn] = pd.to_numeric(X_raw[fn], errors="coerce").fillna(f["default"])
            else:
                nr[fn] = str(val)
                X_raw[fn] = X_raw[fn].astype(str)
        norm_rows.append(nr)

    combined = pd.concat([X_raw, pd.DataFrame(norm_rows)], ignore_index=True)
    X_enc = pd.get_dummies(combined, drop_first=False, dtype=float)
    n_train = len(X_raw)
    is_binary = set(y.dropna().unique()).issubset({0, 1}) and y.nunique() == 2
    return X_enc.iloc[:n_train], X_enc.iloc[n_train:], y, is_binary


def predict_what_if(
    df: pd.DataFrame, target_col: str, inputs: Dict[str, Any]
) -> Dict[str, Any]:
    """Predict outcome with the best CV model, uncertainty intervals, and waterfall explanations."""
    schema = get_simulator_schema(df, target_col)
    if not schema["features"]:
        raise ValueError("No usable predictor columns available.")

    defaults_row = {f["name"]: f["default"] for f in schema["features"]}
    user_row = {f["name"]: inputs.get(f["name"], f["default"]) for f in schema["features"]}

    perturbation_rows = [defaults_row, user_row]
    for f in schema["features"]:
        p_row = dict(user_row)
        p_row[f["name"]] = defaults_row[f["name"]]
        perturbation_rows.append(p_row)

    X_train, X_eval, y, is_binary = _prepare_rows(df, schema, perturbation_rows)
    leaderboard, best_model = benchmark_models(X_train, y, is_binary=is_binary)
    best_name = leaderboard[0]["model"] if leaderboard else "Random Forest"

    # Also fit RF for tree-based uncertainty interval
    if is_binary:
        eval_scores = best_model.predict_proba(X_eval)[:, 1] * 100
        pred_val = round(float(eval_scores[1]), 1)
        baseline = round(float(y.mean()) * 100, 1)
        lower_bound = round(max(0.0, pred_val - 8.0), 1)
        upper_bound = round(min(100.0, pred_val + 8.0), 1)
        unit = "% probability"
    else:
        eval_scores = best_model.predict(X_eval)
        pred_val = round(float(eval_scores[1]), 2)
        baseline = round(float(y.mean()), 2)
        rf = RandomForestRegressor(n_estimators=80, random_state=42).fit(X_train, y)
        tree_preds = np.array([t.predict(X_eval.iloc[1:2].values)[0] for t in rf.estimators_])
        lower_bound = round(float(np.percentile(tree_preds, 15)), 2)
        upper_bound = round(float(np.percentile(tree_preds, 85)), 2)
        unit = ""

    explanations: List[Dict[str, Any]] = []
    for idx, f in enumerate(schema["features"]):
        fname = f["name"]
        impact = round(float(eval_scores[1] - eval_scores[2 + idx]), 2)
        if abs(impact) >= 0.01:
            sign = "+" if impact > 0 else ""
            explanations.append({
                "feature": fname,
                "value": user_row[fname],
                "impact": impact,
                "summary": f"{fname} = {user_row[fname]} ({sign}{impact}{unit})",
            })
    explanations.sort(key=lambda x: abs(x["impact"]), reverse=True)

    diff = round(pred_val - baseline, 2)
    diff_pct = round((diff / abs(baseline)) * 100, 1) if baseline != 0 else 0.0

    return {
        "target_column": target_col,
        "model_used": best_name,
        "prediction": pred_val,
        "lower_bound": lower_bound,
        "upper_bound": upper_bound,
        "baseline_avg": baseline,
        "diff": diff,
        "diff_pct": diff_pct,
        "unit": unit,
        "is_probability": is_binary,
        "explanations": explanations[:5],
    }


def goal_seek(
    df: pd.DataFrame, target_col: str, current_inputs: Dict[str, Any], desired_target: float
) -> Dict[str, Any]:
    """Find minimal 1-to-2 feature adjustments to move prediction closest to desired_target."""
    schema = get_simulator_schema(df, target_col)
    if not schema["features"]:
        raise ValueError("No usable predictor columns available.")

    base_row = {f["name"]: current_inputs.get(f["name"], f["default"]) for f in schema["features"]}
    candidates: List[Tuple[Dict[str, Any], List[Dict[str, Any]]]] = []

    # Generate 1-feature candidate nudges
    for f in schema["features"]:
        fn = f["name"]
        if f["kind"] == "numeric":
            grid = np.linspace(f["min"], f["max"], 9)
            for val in grid:
                r = dict(base_row)
                r_val = round(float(val), 2)
                r[fn] = r_val
                candidates.append((r, [{"feature": fn, "from": base_row[fn], "to": r_val}]))
        else:
            for opt in f.get("options", []):
                if str(opt) != str(base_row[fn]):
                    r = dict(base_row)
                    r[fn] = opt
                    candidates.append((r, [{"feature": fn, "from": base_row[fn], "to": opt}]))

    if not candidates:
        return {"desired_target": desired_target, "achieved_prediction": None, "changes": []}

    rows_only = [c[0] for c in candidates]
    X_train, X_eval, y, is_binary = _prepare_rows(df, schema, rows_only)
    _, best_model = benchmark_models(X_train, y, is_binary=is_binary)

    if is_binary:
        preds = best_model.predict_proba(X_eval)[:, 1] * 100
    else:
        preds = best_model.predict(X_eval)

    best_idx = int(np.argmin(np.abs(preds - desired_target)))
    achieved = round(float(preds[best_idx]), 2)
    return {
        "desired_target": desired_target,
        "achieved_prediction": achieved,
        "changes": candidates[best_idx][1],
    }


def batch_predict_df(
    train_df: pd.DataFrame, target_col: str, score_df: pd.DataFrame
) -> pd.DataFrame:
    """Score every row in score_df using the best trained model on train_df."""
    schema = get_simulator_schema(train_df, target_col)
    feat_names = [f["name"] for f in schema["features"]]
    if not feat_names:
        raise ValueError("No usable predictor columns available.")

    score_rows = []
    for _, row in score_df.iterrows():
        r = {}
        for f in schema["features"]:
            fn = f["name"]
            r[fn] = row[fn] if fn in score_df.columns and not pd.isna(row[fn]) else f["default"]
        score_rows.append(r)

    X_train, X_eval, y, is_binary = _prepare_rows(train_df, schema, score_rows)
    _, best_model = benchmark_models(X_train, y, is_binary=is_binary)

    out = score_df.copy()
    if is_binary:
        out[f"predicted_{target_col}_prob_pct"] = np.round(best_model.predict_proba(X_eval)[:, 1] * 100, 1)
    else:
        out[f"predicted_{target_col}"] = np.round(best_model.predict(X_eval), 2)
    return out
