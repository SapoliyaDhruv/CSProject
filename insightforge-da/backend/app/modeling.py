import time
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.ensemble import (
    GradientBoostingClassifier,
    GradientBoostingRegressor,
    HistGradientBoostingClassifier,
    HistGradientBoostingRegressor,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.linear_model import LinearRegression, LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


def benchmark_models(
    X: pd.DataFrame, y: pd.Series, is_binary: bool
) -> Tuple[List[Dict[str, Any]], Any]:
    """Benchmark 4 sklearn models with CV, return leaderboard and fitted best model."""
    cv_folds = min(5, max(2, len(X) // 4))

    if is_binary:
        candidates = [
            ("Logistic Regression", make_pipeline(StandardScaler(), LogisticRegression(max_iter=500, random_state=42))),
            ("Random Forest", RandomForestClassifier(n_estimators=80, random_state=42)),
            ("Gradient Boosting", GradientBoostingClassifier(n_estimators=80, random_state=42)),
            ("HistGradientBoosting", HistGradientBoostingClassifier(max_iter=80, random_state=42)),
        ]
        scoring = "accuracy"
        metric_name = "Accuracy %"
    else:
        candidates = [
            ("Linear Regression", make_pipeline(StandardScaler(), LinearRegression())),
            ("Random Forest", RandomForestRegressor(n_estimators=80, random_state=42)),
            ("Gradient Boosting", GradientBoostingRegressor(n_estimators=80, random_state=42)),
            ("HistGradientBoosting", HistGradientBoostingRegressor(max_iter=80, random_state=42)),
        ]
        scoring = "r2"
        metric_name = "R² Score %"

    leaderboard: List[Dict[str, Any]] = []
    best_score = -1e9
    best_model = None
    best_name = ""

    for name, est in candidates:
        t0 = time.perf_counter()
        try:
            scores = cross_val_score(est, X, y, cv=cv_folds, scoring=scoring)
            raw_score = float(np.mean(scores))
            score_pct = round(max(0.0, min(100.0, raw_score * 100)), 1)
            est.fit(X, y)
            elapsed_ms = round((time.perf_counter() - t0) * 1000, 1)
            leaderboard.append({
                "model": name,
                "metric": metric_name,
                "score_pct": score_pct,
                "training_ms": elapsed_ms,
                "is_best": False,
            })
            if raw_score > best_score:
                best_score = raw_score
                best_model = est
                best_name = name
        except Exception:
            continue

    leaderboard.sort(key=lambda r: r["score_pct"], reverse=True)
    for row in leaderboard:
        if row["model"] == best_name:
            row["is_best"] = True

    if best_model is None:
        fallback = RandomForestClassifier(n_estimators=80, random_state=42) if is_binary else RandomForestRegressor(n_estimators=80, random_state=42)
        fallback.fit(X, y)
        best_model = fallback

    return leaderboard, best_model
