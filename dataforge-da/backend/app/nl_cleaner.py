import re
from typing import Any, Dict, List, Tuple


def _match_columns(clause: str, columns: List[str]) -> List[str]:
    lower_clause = clause.lower()
    matched = []
    for col in columns:
        col_norm = col.lower().replace("_", " ")
        if col.lower() in lower_clause or col_norm in lower_clause:
            matched.append(col)
    return matched


def parse_natural_language_command(
    instruction: str, columns: List[str]
) -> List[Tuple[str, Dict[str, Any]]]:
    """Translate plain-English cleaning instructions into (action, params) steps."""
    text = instruction.strip()
    if not text:
        raise ValueError("Please enter a cleaning instruction.")

    clauses = [c.strip() for c in re.split(r"\band\b|,|;", text, flags=re.IGNORECASE) if c.strip()]
    actions: List[Tuple[str, Dict[str, Any]]] = []

    for clause in clauses:
        low = clause.lower()
        cols = _match_columns(clause, columns)

        # 1. Row filter: "remove rows where <col> > 30" or "keep rows where <col> == usa"
        filter_match = re.search(
            r"(remove|drop|delete|keep)\s+rows?\s+where\s+(.+?)\s*(>=|<=|!=|==|>|<|=)\s*([^\s]+)",
            low,
        )
        if filter_match:
            verb, col_hint, op, raw_val = filter_match.groups()
            if op == "=":
                op = "=="
            matched_col = _match_columns(col_hint, columns)
            if not matched_col:
                raise ValueError(f"Could not match column in '{col_hint}'.")
            actions.append((
                "filter_rows",
                {
                    "column": matched_col[0],
                    "operator": op,
                    "value": raw_val.strip("\"'"),
                    "keep": verb == "keep",
                },
            ))
            continue

        # 2. Duplicates
        if "duplicate" in low:
            actions.append(("remove_duplicates", {"subset": cols, "keep": "first"}))
            continue

        # 3. Column names / snake_case
        if "column name" in low or "header" in low or "snake" in low:
            actions.append(("standardize_columns", {}))
            continue

        # 4. Whitespace
        if "space" in low or "trim" in low or "whitespace" in low:
            actions.append(("trim_whitespace", {"columns": cols}))
            continue

        # 5. Currency / percent
        if "currency" in low or "$" in low or "percent" in low or "%" in low or "number" in low:
            actions.append(("parse_numeric_strings", {"columns": cols}))
            continue

        # 6. Dates
        if "date" in low:
            extract = "extract" in low or "part" in low or "year" in low
            actions.append(("parse_dates", {"columns": cols, "extract_features": extract}))
            continue

        # 7. Outliers
        if "outlier" in low or "extreme" in low or "spike" in low:
            treatment = "remove" if any(w in low for w in ("remove", "drop", "delete")) else "cap"
            method = "zscore" if "z" in low else "iqr"
            actions.append(("handle_outliers", {"method": method, "treatment": treatment, "columns": cols}))
            continue

        # 8. Missing values / empty cells
        if any(w in low for w in ("empty", "missing", "null", "blank", "na", "fill", "impute")):
            strategy = "auto"
            if "mean" in low or "average" in low:
                strategy = "mean"
            elif "median" in low or "middle" in low:
                strategy = "median"
            elif "mode" in low or "frequent" in low or "common" in low:
                strategy = "mode"
            elif "knn" in low:
                strategy = "knn"
            elif "drop" in low or "remove" in low or "delete" in low:
                strategy = "drop_rows"
            actions.append(("impute_missing", {"strategy": strategy, "columns": cols}))
            continue

        # 9. Drop columns
        if any(w in low for w in ("drop", "delete", "remove")) and cols:
            actions.append(("drop_columns", {"columns": cols}))
            continue

        # 10. Text case
        if "title" in low or "lower" in low or "upper" in low or "case" in low:
            case = "lower" if "lower" in low else ("upper" if "upper" in low else "title")
            actions.append(("standardize_text_case", {"columns": cols, "case": case}))
            continue

    if not actions:
        raise ValueError(
            "Could not understand that instruction. Try e.g.: 'remove duplicates, fill empty values with median, and remove rows where leave_days > 30'."
        )
    return actions
