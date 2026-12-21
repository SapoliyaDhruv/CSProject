import difflib
import io
import re
import sqlite3
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

import pandas as pd


FORBIDDEN_SQL_RE = re.compile(
    r"\b(DROP|DELETE|UPDATE|INSERT|ALTER|ATTACH|DETACH|PRAGMA|VACUUM|REPLACE|CREATE|TRUNCATE)\b",
    re.IGNORECASE,
)


def _clean_identifier(name: str, fallback: str = "col") -> str:
    s = re.sub(r"[^\w\s]", "", str(name).strip())
    s = re.sub(r"[\s\-]+", "_", s).lower().strip("_")
    if not s or s[0].isdigit():
        s = f"t_{s}" if s else fallback
    return s


def load_dataframe_from_bytes(content: bytes, filename: str) -> pd.DataFrame:
    if not content:
        raise ValueError(f"File '{filename}' is empty.")
    ext = Path(filename).suffix.lower()
    if ext in (".xlsx", ".xls"):
        df = pd.read_excel(io.BytesIO(content))
    elif ext == ".json":
        df = pd.read_json(io.StringIO(content.decode("utf-8", errors="replace")))
    else:
        text = content.decode("utf-8", errors="replace")
        df = pd.read_csv(io.StringIO(text), sep=None, engine="python")
    if df.empty or len(df.columns) == 0:
        raise ValueError(f"File '{filename}' contains no tabular data.")
    df.columns = [_clean_identifier(c, f"col_{i}") for i, c in enumerate(df.columns)]
    return df


def register_table(conn: sqlite3.Connection, content: bytes, filename: str) -> str:
    df = load_dataframe_from_bytes(content, filename)
    table_name = _clean_identifier(Path(filename).stem, "table_1")
    df.to_sql(table_name, conn, if_exists="replace", index=False)
    return table_name


def inspect_schema(conn: sqlite3.Connection) -> Dict[str, Any]:
    cur = conn.cursor()
    table_names = [
        r[0]
        for r in cur.execute(
            "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
        ).fetchall()
    ]

    tables: List[Dict[str, Any]] = []
    col_to_tables: Dict[str, List[str]] = {}

    for tname in table_names:
        cols_info = cur.execute(f'PRAGMA table_info("{tname}")').fetchall()
        row_count = cur.execute(f'SELECT COUNT(*) FROM "{tname}"').fetchone()[0]
        cols = []
        for c in cols_info:
            cname = str(c[1])
            ctype = str(c[2] or "TEXT").upper()
            cols.append({"name": cname, "type": ctype})
            col_to_tables.setdefault(cname, []).append(tname)
        tables.append({"name": tname, "rows": int(row_count), "columns": cols})

    relationships = []
    for col, tlist in col_to_tables.items():
        if len(tlist) >= 2 and (col.endswith("_id") or col == "id"):
            for i in range(len(tlist) - 1):
                relationships.append({
                    "from_table": tlist[0],
                    "to_table": tlist[i + 1],
                    "column": col,
                })

    return {"tables": tables, "relationships": relationships}


def profile_sqlite_table(conn: sqlite3.Connection, table_name: str) -> Dict[str, Any]:
    """Return null counts, distinct counts, min/max, and top values for each column in a SQLite table."""
    cur = conn.cursor()
    existing = [
        r[0]
        for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
    ]
    if table_name not in existing:
        raise ValueError(f"Table '{table_name}' not found.")

    cols_info = cur.execute(f'PRAGMA table_info("{table_name}")').fetchall()
    total_rows = int(cur.execute(f'SELECT COUNT(*) FROM "{table_name}"').fetchone()[0])

    col_profiles: List[Dict[str, Any]] = []
    for c in cols_info:
        cname = str(c[1])
        ctype = str(c[2] or "TEXT").upper()
        stats_row = cur.execute(
            f'SELECT SUM(CASE WHEN "{cname}" IS NULL THEN 1 ELSE 0 END), '
            f'COUNT(DISTINCT "{cname}"), MIN("{cname}"), MAX("{cname}") '
            f'FROM "{table_name}"'
        ).fetchone()
        null_count = int(stats_row[0] or 0)
        distinct_count = int(stats_row[1] or 0)
        min_val = stats_row[2]
        max_val = stats_row[3]

        top_rows = cur.execute(
            f'SELECT "{cname}", COUNT(*) AS cnt FROM "{table_name}" '
            f'WHERE "{cname}" IS NOT NULL GROUP BY "{cname}" ORDER BY cnt DESC LIMIT 3'
        ).fetchall()
        top_values = [{"value": str(r[0]), "count": int(r[1])} for r in top_rows]

        col_profiles.append({
            "name": cname,
            "type": ctype,
            "null_count": null_count,
            "distinct_count": distinct_count,
            "min": None if min_val is None else str(min_val),
            "max": None if max_val is None else str(max_val),
            "top_values": top_values,
        })

    return {"table": table_name, "rows": total_rows, "columns": col_profiles}


def _infer_chart_hint(columns: List[str], rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    if not rows or len(columns) < 2:
        return {"can_chart": False, "type": "none", "x": None, "y": None}

    first_row = rows[0]
    cat_cols = []
    num_cols = []
    for c in columns:
        val = first_row.get(c)
        if isinstance(val, (int, float)) and not isinstance(val, bool):
            num_cols.append(c)
        else:
            cat_cols.append(c)

    if cat_cols and num_cols and len(rows) <= 50:
        x_col = cat_cols[0]
        y_col = num_cols[0]
        is_time = any(k in x_col.lower() for k in ("date", "month", "year", "period", "day"))
        return {
            "can_chart": True,
            "type": "line" if is_time else "bar",
            "x": x_col,
            "y": y_col,
            "y_options": num_cols,
        }
    return {"can_chart": False, "type": "none", "x": None, "y": None}


def execute_safe_sql(
    conn: sqlite3.Connection, sql: str, max_rows: int = 500
) -> Dict[str, Any]:
    """Execute a strictly read-only SELECT / WITH SQL query and return formatted rows + timing."""
    cleaned = sql.strip().rstrip(";").strip()
    if not cleaned:
        raise ValueError("SQL query cannot be empty.")

    # Strip SQL line/block comments before checking safety
    no_comments = re.sub(r"--[^\n]*", "", cleaned)
    no_comments = re.sub(r"/\*[\s\S]*?\*/", "", no_comments).strip()
    upper_start = no_comments.upper()

    if not (upper_start.startswith("SELECT") or upper_start.startswith("WITH")):
        raise ValueError("Only read-only SELECT or WITH (CTE) queries are allowed.")

    # Strip quoted string literals before checking forbidden keywords
    no_strings = re.sub(r"'[^']*'|\"[^\"]*\"", "", no_comments)
    if ";" in no_strings:
        raise ValueError("Only a single SQL statement can be run at a time.")
    match = FORBIDDEN_SQL_RE.search(no_strings)
    if match:
        raise ValueError(f"Write/DDL keyword '{match.group(1).upper()}' is blocked in read-only mode.")

    t0 = time.perf_counter()
    try:
        cur = conn.cursor()
        cur.execute(cleaned)
        raw_names = [desc[0] for desc in (cur.description or [])]
        seen_cols: Dict[str, int] = {}
        col_names: List[str] = []
        for name in raw_names:
            if name in seen_cols:
                seen_cols[name] += 1
                col_names.append(f"{name}_{seen_cols[name]}")
            else:
                seen_cols[name] = 1
                col_names.append(name)
        fetched = cur.fetchmany(max_rows)
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
    except sqlite3.Error as exc:
        err_msg = str(exc)
        hint = ""
        schema = inspect_schema(conn)
        all_tables = [t["name"] for t in schema["tables"]]
        all_cols = [c["name"] for t in schema["tables"] for c in t["columns"]]

        col_m = re.search(r"no such column:\s*([^\s;]+)", err_msg, re.IGNORECASE)
        if col_m:
            bad = col_m.group(1).split(".")[-1]
            matches = difflib.get_close_matches(bad, all_cols, n=2, cutoff=0.45)
            if matches:
                hint = f" Did you mean column '{matches[0]}'?"
        tbl_m = re.search(r"no such table:\s*([^\s;]+)", err_msg, re.IGNORECASE)
        if tbl_m:
            bad_t = tbl_m.group(1)
            matches = difflib.get_close_matches(bad_t, all_tables, n=2, cutoff=0.45)
            if matches:
                hint = f" Did you mean table '{matches[0]}'?"
        raise ValueError(f"SQL Error: {err_msg}.{hint}")

    rows = [dict(zip(col_names, r)) for r in fetched]
    chart_hint = _infer_chart_hint(col_names, rows)

    return {
        "sql": cleaned,
        "columns": col_names,
        "rows": rows,
        "row_count": len(rows),
        "truncated": len(rows) == max_rows,
        "elapsed_ms": elapsed_ms,
        "chart_hint": chart_hint,
    }
