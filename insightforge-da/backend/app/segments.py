from typing import Any, Dict, List

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler

from app.insights import _is_id_column


def compute_segments(df: pd.DataFrame, n_clusters: int = 3) -> Dict[str, Any]:
    """Run K-Means clustering, compute Silhouette Scores for optimal k, and project to 2D PCA."""
    num_cols = [
        str(c)
        for c in df.select_dtypes(include=[np.number]).columns
        if not _is_id_column(str(c), df[c])
    ]
    if len(num_cols) < 2 or len(df) < 4:
        return {
            "n_clusters": 0,
            "optimal_k": 0,
            "silhouette_scores": [],
            "features": num_cols,
            "points": [],
            "profiles": [],
            "message": "Need at least 2 numeric columns and 4+ rows to form segments.",
        }

    X_raw = df[num_cols].fillna(df[num_cols].median())
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X_raw)

    # Evaluate Silhouette Score across k=2..5
    max_k = min(5, len(df) - 1)
    sil_scores: List[Dict[str, Any]] = []
    best_k = 2
    best_sil = -1.0
    for cand_k in range(2, max_k + 1):
        km_cand = KMeans(n_clusters=cand_k, random_state=42, n_init=10)
        cand_labels = km_cand.fit_predict(X_scaled)
        if len(set(cand_labels)) > 1:
            sc = round(float(silhouette_score(X_scaled, cand_labels)), 3)
            sil_scores.append({"k": cand_k, "score": sc})
            if sc > best_sil:
                best_sil = sc
                best_k = cand_k

    k = max(2, min(n_clusters, max_k))
    km = KMeans(n_clusters=k, random_state=42, n_init=10)
    labels = km.fit_predict(X_scaled)

    pca = PCA(n_components=2, random_state=42)
    coords = pca.fit_transform(X_scaled)

    points = [
        {
            "row": i + 1,
            "segment": int(labels[i]) + 1,
            "x": round(float(coords[i, 0]), 3),
            "y": round(float(coords[i, 1]), 3),
        }
        for i in range(len(df))
    ]

    overall_means = X_raw.mean()
    profiles: List[Dict[str, Any]] = []
    for seg_idx in range(k):
        mask = labels == seg_idx
        seg_df = X_raw[mask]
        count = int(mask.sum())
        pct = round((count / len(df)) * 100, 1)

        avgs = {c: round(float(seg_df[c].mean()), 2) for c in num_cols}
        traits = []
        for c in num_cols[:4]:
            base = overall_means[c]
            if base != 0:
                diff_pct = ((avgs[c] - base) / abs(base)) * 100
                if diff_pct >= 20:
                    traits.append(f"High {c} (+{diff_pct:.0f}%)")
                elif diff_pct <= -20:
                    traits.append(f"Low {c} ({diff_pct:.0f}%)")
        label = ", ".join(traits[:2]) if traits else f"Balanced Segment {seg_idx + 1}"

        profiles.append({
            "segment": seg_idx + 1,
            "label": label,
            "count": count,
            "pct": pct,
            "averages": avgs,
        })

    return {
        "n_clusters": k,
        "optimal_k": best_k,
        "silhouette_scores": sil_scores,
        "features": num_cols,
        "points": points,
        "profiles": profiles,
        "message": None,
    }
