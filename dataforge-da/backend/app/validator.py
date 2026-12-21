import re
from typing import Any, Dict, List

import pandas as pd


def evaluate_validation_rules(df: pd.DataFrame, rules: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Evaluate Great-Expectations-style data validation rules against the current DataFrame."""
    results: List[Dict[str, Any]] = []

    for rule in rules:
        col = rule.get("column", "")
        rtype = rule.get("rule_type", "not_null")
        if col not in df.columns:
            results.append({
                "column": col,
                "rule_type": rtype,
                "passed": False,
                "violations": len(df),
                "message": f"Column '{col}' not found.",
                "failing_rows": [],
            })
            continue

        s = df[col]
        fail_mask = pd.Series(False, index=df.index)
        desc = ""

        if rtype == "not_null":
            fail_mask = s.isna()
            desc = f"'{col}' must not be empty"
        elif rtype == "unique":
            fail_mask = s.duplicated(keep=False) & s.notna()
            desc = f"'{col}' must be unique"
        elif rtype == "range":
            min_v = rule.get("min")
            max_v = rule.get("max")
            num = pd.to_numeric(s, errors="coerce")
            fail_mask = num.isna()
            if min_v is not None and min_v != "":
                fail_mask = fail_mask | (num < float(min_v))
            if max_v is not None and max_v != "":
                fail_mask = fail_mask | (num > float(max_v))
            desc = f"'{col}' between {min_v} and {max_v}"
        elif rtype == "regex":
            pattern = str(rule.get("pattern", ""))
            try:
                rx = re.compile(pattern)
                fail_mask = s.isna() | ~s.astype(str).str.match(rx)
                desc = f"'{col}' matches '{pattern}'"
            except re.error as exc:
                results.append({
                    "column": col,
                    "rule_type": rtype,
                    "passed": False,
                    "violations": len(df),
                    "message": f"Invalid regex: {exc}",
                    "failing_rows": [],
                })
                continue

        v_count = int(fail_mask.sum())
        failing_rows = [int(i + 1) for i in df.index[fail_mask][:10]]
        results.append({
            "column": col,
            "rule_type": rtype,
            "description": desc,
            "passed": v_count == 0,
            "violations": v_count,
            "failing_rows": failing_rows,
        })

    return results
