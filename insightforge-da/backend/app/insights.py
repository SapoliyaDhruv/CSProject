from typing import Any, Dict, List, Optional

import numpy as np
import pandas as pd
from scipy import stats
from sklearn.ensemble import IsolationForest, RandomForestClassifier, RandomForestRegressor
from sklearn.model_selection import cross_val_score

from app.modeling import benchmark_models


def _is_id_column(name: str, series: pd.Series) -> bool:
    low = name.lower()
    if low == "id" or low.endswith("_id") or low.startswith("id_"):
        return True
    if pd.api.types.is_numeric_dtype(series) and series.nunique() == len(series) and len(series) > 5:
        if pd.api.types.is_integer_dtype(series) and series.is_monotonic_increasing:
            return True
    return False


def _pick_default_target(df: pd.DataFrame) -> Optional[str]:
    num_cols = [c for c in df.select_dtypes(include=[np.number]).columns if not _is_id_column(str(c), df[c])]
    if not num_cols:
        return None
    for preferred in ("revenue", "sales", "profit", "churned", "churn", "amount", "salary", "score"):
        for c in num_cols:
            if preferred in str(c).lower():
                return str(c)
    return str(num_cols[-1])


def _find_date_column(df: pd.DataFrame) -> Optional[str]:
    for c in df.columns:
        if pd.api.types.is_datetime64_any_dtype(df[c]):
            return str(c)
        if any(k in str(c).lower() for k in ("date", "time", "month", "year")):
            parsed = pd.to_datetime(df[c], errors="coerce", format="mixed")
            if parsed.notna().mean() > 0.7:
                return str(c)
    return None


def generate_insights(df: pd.DataFrame, target_col: Optional[str] = None) -> Dict[str, Any]:
    """Discover statistically validated drivers, Pareto concentration, trends + forecast, and anomalies."""
    work = df.copy()
    num_cols = [str(c) for c in work.select_dtypes(include=[np.number]).columns if not _is_id_column(str(c), work[c])]
    cat_cols = [
        str(c)
        for c in work.select_dtypes(include=["object", "string", "category"]).columns
        if not _is_id_column(str(c), work[c]) and 2 <= work[c].nunique(dropna=True) <= 20
    ]

    if target_col not in work.columns:
        target_col = _pick_default_target(work)

    conclusions: List[Dict[str, Any]] = []
    drivers: List[Dict[str, Any]] = []
    pareto_findings: List[Dict[str, Any]] = []
    trend_data: Dict[str, Any] = {"column": None, "points": [], "forecast": [], "growth_pct": None}
    anomalies: List[Dict[str, Any]] = []
    model_metrics: Optional[Dict[str, Any]] = None
    leaderboard: List[Dict[str, Any]] = []
    warnings: List[str] = []
    recommendations: List[str] = []

    # Sanity checks
    if len(work) < 30:
        warnings.append(
            f"Small dataset ({len(work)} rows): statistical confidence is limited; collect 30+ rows for stronger generalization."
        )
    missing_pct = (work.isna().sum().sum() / max(work.size, 1)) * 100
    if missing_pct > 15:
        warnings.append(
            f"High missingness ({missing_pct:.1f}% empty cells): consider cleaning in DataForge DA first."
        )

    # 1. Key Drivers + Model Leaderboard + p-value Significance
    if target_col and target_col in work.columns and pd.api.types.is_numeric_dtype(work[target_col]):
        y = work[target_col].fillna(work[target_col].median())
        feat_cols = [c for c in (num_cols + cat_cols) if c != target_col]
        if feat_cols and len(work) >= 6:
            X = pd.get_dummies(work[feat_cols].fillna(0), drop_first=False, dtype=float)
            is_binary = y.nunique() <= 5
            leaderboard, _ = benchmark_models(X, y, is_binary=is_binary)
            if leaderboard:
                top_m = leaderboard[0]
                score_pct = top_m["score_pct"]
                confidence = "High" if score_pct >= 75 else "Moderate" if score_pct >= 50 else "Low"
                model_metrics = {
                    "best_model": top_m["model"],
                    "score_label": top_m["metric"],
                    "score_pct": score_pct,
                    "confidence": confidence,
                    "cv_folds": min(5, max(2, len(work) // 4)),
                }

            model = (
                RandomForestClassifier(n_estimators=80, random_state=42)
                if is_binary
                else RandomForestRegressor(n_estimators=80, random_state=42)
            )
            model.fit(X, y)

            col_imp: Dict[str, float] = {c: 0.0 for c in feat_cols}
            for col_name, imp in zip(X.columns, model.feature_importances_):
                matched = False
                for orig in feat_cols:
                    if col_name == orig or col_name.startswith(f"{orig}_"):
                        col_imp[orig] += float(imp)
                        matched = True
                        break
                if not matched:
                    col_imp[col_name] = float(imp)

            sorted_imp = sorted(col_imp.items(), key=lambda x: x[1], reverse=True)
            for feat, imp in sorted_imp[:6]:
                direction = "categorical"
                corr_val = None
                p_val = None
                if feat in num_cols:
                    pair = work[[feat, target_col]].dropna()
                    if len(pair) >= 3 and pair[feat].std() > 0 and pair[target_col].std() > 0:
                        r, p = stats.pearsonr(pair[feat], pair[target_col])
                        corr_val = round(float(r), 3)
                        p_val = round(float(p), 4)
                        direction = "positive" if corr_val >= 0 else "negative"
                else:
                    groups = [
                        grp[target_col].dropna().values
                        for _, grp in work.groupby(feat)
                        if len(grp[target_col].dropna()) >= 2
                    ]
                    if len(groups) >= 2:
                        try:
                            _, p = stats.f_oneway(*groups)
                            if not np.isnan(p):
                                p_val = round(float(p), 4)
                        except Exception:
                            pass

                is_sig = p_val is not None and p_val < 0.05
                if corr_val is not None and abs(corr_val) >= 0.96:
                    warnings.append(
                        f"Potential data leakage: '{feat}' has {corr_val:+.2f} correlation with '{target_col}'."
                    )
                drivers.append({
                    "feature": feat,
                    "importance_pct": round(imp * 100, 1),
                    "direction": direction,
                    "correlation": corr_val,
                    "p_value": p_val,
                    "is_significant": is_sig,
                })

            if drivers:
                top = drivers[0]
                if top["direction"] == "positive":
                    recommendations.append(
                        f"Increase or prioritize '{top['feature']}' — it is the #1 positive driver of '{target_col}' ({top['importance_pct']}% influence)."
                    )
                elif top["direction"] == "negative":
                    recommendations.append(
                        f"Reduce or monitor '{top['feature']}' — higher values strongly pull '{target_col}' down ({top['importance_pct']}% influence)."
                    )
                else:
                    recommendations.append(
                        f"Segment your strategy by '{top['feature']}' — it is the strongest categorical driver of '{target_col}' ({top['importance_pct']}% influence)."
                    )

            if drivers:
                top = drivers[0]
                sig_note = (
                    f" (statistically significant, p={top['p_value']})"
                    if top["is_significant"]
                    else ""
                )
                dir_text = (
                    "moves in the same direction as"
                    if top["direction"] == "positive"
                    else "moves opposite to"
                    if top["direction"] == "negative"
                    else "strongly separates"
                )
                conclusions.append({
                    "title": f"Biggest driver of {target_col}: {top['feature']}",
                    "detail": f"{top['feature']} explains {top['importance_pct']}% of the variation in {target_col} and {dir_text} {target_col}{sig_note}.",
                    "type": "driver",
                    "is_significant": top["is_significant"],
                })

    # 2. Pareto (80/20) Concentration
    for cat in cat_cols[:4]:
        if target_col and pd.api.types.is_numeric_dtype(work[target_col]) and work[target_col].min() >= 0:
            grouped = work.groupby(cat, dropna=True)[target_col].sum().sort_values(ascending=False)
            metric_label = target_col
        else:
            grouped = work[cat].value_counts()
            metric_label = "rows"

        total = float(grouped.sum())
        if total > 0 and len(grouped) >= 2:
            top2_share = round(float(grouped.head(2).sum() / total) * 100, 1)
            top_name = str(grouped.index[0])
            top1_share = round(float(grouped.iloc[0] / total) * 100, 1)
            pareto_findings.append({
                "column": cat,
                "top_category": top_name,
                "top1_pct": top1_share,
                "top2_pct": top2_share,
                "breakdown": [
                    {"category": str(k), "value": round(float(v), 2)}
                    for k, v in grouped.head(6).items()
                ],
            })
            if top2_share >= 60:
                conclusions.append({
                    "title": f"High concentration in {cat}",
                    "detail": f"The top 2 {cat} groups (led by '{top_name}' at {top1_share}%) account for {top2_share}% of all {metric_label}.",
                    "type": "pareto",
                    "is_significant": True,
                })

    # 3. Time Trend + 3-Period Forecast
    date_col = _find_date_column(work)
    if date_col and target_col and pd.api.types.is_numeric_dtype(work[target_col]):
        dt_series = pd.to_datetime(work[date_col], errors="coerce", format="mixed")
        temp = work.assign(_dt=dt_series).dropna(subset=["_dt"]).sort_values("_dt")
        if len(temp) >= 4:
            temp["_period"] = temp["_dt"].dt.to_period("M").astype(str)
            if temp["_period"].nunique() < 2:
                temp["_period"] = temp["_dt"].dt.strftime("%Y-%m-%d")
            agg = temp.groupby("_period")[target_col].sum()
            if len(agg) >= 2 and agg.iloc[0] != 0:
                growth_pct = round(float(((agg.iloc[-1] - agg.iloc[0]) / abs(agg.iloc[0])) * 100), 1)
                peak_period = str(agg.idxmax())

                points = [
                    {"period": str(p), "actual": round(float(v), 2), "forecast": None, "lower": None, "upper": None}
                    for p, v in agg.items()
                ]

                # Simple linear trend forecast for next 3 periods
                y_vals = agg.values.astype(float)
                x_idx = np.arange(len(y_vals), dtype=float)
                slope, intercept = np.polyfit(x_idx, y_vals, 1)
                resid_std = float(np.std(y_vals - (slope * x_idx + intercept))) if len(y_vals) > 2 else 0.0
                for step_ahead in range(1, 4):
                    nx = len(y_vals) - 1 + step_ahead
                    pred_v = max(0.0, slope * nx + intercept)
                    band = 1.5 * resid_std
                    points.append({
                        "period": f"+{step_ahead} next",
                        "actual": None,
                        "forecast": round(float(pred_v), 2),
                        "lower": round(float(max(0.0, pred_v - band)), 2),
                        "upper": round(float(pred_v + band), 2),
                    })

                trend_data = {
                    "column": date_col,
                    "growth_pct": growth_pct,
                    "peak_period": peak_period,
                    "points": points,
                }
                direction_word = "grew" if growth_pct >= 0 else "dropped"
                conclusions.append({
                    "title": f"{target_col} {direction_word} {abs(growth_pct)}% over time",
                    "detail": f"Across {date_col}, {target_col} {direction_word} from {round(float(agg.iloc[0]), 2)} to {round(float(agg.iloc[-1]), 2)}, peaking in {peak_period}.",
                    "type": "trend",
                    "is_significant": True,
                })

    # 4. Multi-Column Anomaly Detection
    if len(num_cols) >= 2 and len(work) >= 8:
        iso_df = work[num_cols].fillna(work[num_cols].median())
        iso = IsolationForest(contamination=0.1, random_state=42)
        preds = iso.fit_predict(iso_df)
        scores = iso.decision_function(iso_df)
        anom_indices = [idx for idx, p in enumerate(preds) if p == -1]
        anom_indices.sort(key=lambda i: scores[i])

        for idx in anom_indices[:5]:
            row_dict = {
                str(c): (None if pd.isna(work.iloc[idx][c]) else str(work.iloc[idx][c]))
                for c in work.columns[:6]
            }
            reasons = []
            for c in num_cols:
                std = work[c].std()
                if std and std > 0:
                    z = abs((work.iloc[idx][c] - work[c].mean()) / std)
                    if z >= 1.8:
                        reasons.append(f"{c}={work.iloc[idx][c]}")
            anomalies.append({
                "row_number": int(idx + 1),
                "reason": ", ".join(reasons) if reasons else "Unusual multi-column combination",
                "preview": row_dict,
            })

        if anomalies:
            conclusions.append({
                "title": f"Found {len(anomalies)} unusual record(s)",
                "detail": f"Row #{anomalies[0]['row_number']} stood out most ({anomalies[0]['reason']}).",
                "type": "anomaly",
                "is_significant": True,
            })

    if pareto_findings:
        p0 = pareto_findings[0]
        recommendations.append(
            f"Focus on top '{p0['column']}' group '{p0['top_category']}' ({p0['top1_pct']}% share) while auditing underperforming groups."
        )
    if anomalies:
        recommendations.append(
            f"Inspect the {len(anomalies)} flagged unusual record(s) (starting with Row #{anomalies[0]['row_number']}) to verify data accuracy or catch edge cases."
        )

    return {
        "target_column": target_col,
        "available_targets": num_cols,
        "model_metrics": model_metrics,
        "leaderboard": leaderboard,
        "warnings": warnings,
        "recommendations": recommendations,
        "conclusions": conclusions,
        "drivers": drivers,
        "pareto": pareto_findings,
        "trend": trend_data,
        "anomalies": anomalies,
    }
