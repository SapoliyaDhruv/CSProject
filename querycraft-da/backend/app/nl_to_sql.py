import re
from typing import Any, Dict, List, Optional, Tuple


def _find_best_column(
    text: str, tables: List[Dict[str, Any]], want_numeric: Optional[bool] = None
) -> Optional[Tuple[str, str]]:
    low = text.lower()
    for t in tables:
        tname = t["name"]
        for c in t["columns"]:
            cname = c["name"]
            ctype = c["type"]
            is_num = any(k in ctype for k in ("INT", "REAL", "FLOAT", "NUM", "DEC"))
            if want_numeric is True and not is_num:
                continue
            if want_numeric is False and is_num:
                continue
            if cname in low or cname.replace("_", " ") in low:
                return tname, cname
    return None


def _find_join_path(
    t1: str, t2: str, relationships: List[Dict[str, Any]], tables: List[Dict[str, Any]]
) -> Optional[str]:
    for rel in relationships:
        if {rel["from_table"], rel["to_table"]} == {t1, t2}:
            return rel["column"]
    # Fallback: check shared column names
    t1_cols = {c["name"] for t in tables if t["name"] == t1 for c in t["columns"]}
    t2_cols = {c["name"] for t in tables if t["name"] == t2 for c in t["columns"]}
    shared = t1_cols & t2_cols
    if shared:
        return sorted(shared)[0]
    return None


def translate_nl_to_sql(question: str, schema: Dict[str, Any]) -> Dict[str, Any]:
    """Translate a plain-English analytics question into a clean, editable SQL query."""
    q = question.strip()
    if not q:
        raise ValueError("Please enter a question to translate into SQL.")
    low = q.lower()
    tables = schema.get("tables", [])
    rels = schema.get("relationships", [])
    if not tables:
        raise ValueError("No tables loaded in this session.")

    # Detect aggregation
    agg = "SUM"
    if any(w in low for w in ("average", "avg", "mean")):
        agg = "AVG"
    elif any(w in low for w in ("count", "how many", "number of")):
        agg = "COUNT"
    elif any(w in low for w in ("max", "highest", "largest")):
        agg = "MAX"
    elif any(w in low for w in ("min", "lowest", "smallest")):
        agg = "MIN"

    # Detect Top-N limit
    limit_match = re.search(r"\btop\s+(\d+)\b", low)
    limit = int(limit_match.group(1)) if limit_match else 50

    metric_match = _find_best_column(low, tables, want_numeric=True)
    group_match = _find_best_column(low, tables, want_numeric=False)

    # Check if user asks for monthly / time trend
    wants_month = any(w in low for w in ("month", "monthly", "trend", "over time"))
    if wants_month:
        date_col = None
        for t in tables:
            for c in t["columns"]:
                if "date" in c["name"]:
                    date_col = (t["name"], c["name"])
                    break
            if date_col:
                break
        if date_col:
            dt_t, dt_c = date_col
            if not metric_match:
                # pick first non-id numeric column in same table
                for t in tables:
                    if t["name"] == dt_t:
                        for c in t["columns"]:
                            if "INT" in c["type"] or "REAL" in c["type"]:
                                if not c["name"].endswith("_id"):
                                    metric_match = (dt_t, c["name"])
                                    break
            if metric_match:
                m_t, m_c = metric_match
                sql = (
                    f"SELECT strftime('%Y-%m', {dt_t}.{dt_c}) AS month,\n"
                    f"       ROUND({agg}({m_t}.{m_c}), 2) AS total_{m_c}\n"
                    f"FROM {dt_t}\n"
                    f"GROUP BY month\n"
                    f"ORDER BY month;"
                )
                return {"sql": sql, "explanation": f"Monthly {agg.lower()} of {m_c}."}

    # Check if user asks for ranking / window function
    if "rank" in low and group_match and metric_match:
        g_t, g_c = group_match
        m_t, m_c = metric_match
        join_sql = ""
        if g_t != m_t:
            jk = _find_join_path(m_t, g_t, rels, tables)
            if jk:
                join_sql = f"JOIN {g_t} ON {m_t}.{jk} = {g_t}.{jk}\n"
        sql = (
            f"SELECT {g_t}.{g_c},\n"
            f"       ROUND({agg}({m_t}.{m_c}), 2) AS metric_value,\n"
            f"       RANK() OVER (ORDER BY {agg}({m_t}.{m_c}) DESC) AS rank_num\n"
            f"FROM {m_t}\n"
            f"{join_sql}"
            f"GROUP BY {g_t}.{g_c}\n"
            f"ORDER BY rank_num\n"
            f"LIMIT {limit};"
        )
        return {"sql": sql, "explanation": f"Ranks {g_c} by {agg.lower()} {m_c} using RANK()."}

    # Grouped aggregation (supports auto-JOIN across tables!)
    if group_match:
        g_t, g_c = group_match
        if agg == "COUNT" and not metric_match:
            sql = (
                f"SELECT {g_t}.{g_c},\n"
                f"       COUNT(*) AS row_count\n"
                f"FROM {g_t}\n"
                f"GROUP BY {g_t}.{g_c}\n"
                f"ORDER BY row_count DESC\n"
                f"LIMIT {limit};"
            )
            return {"sql": sql, "explanation": f"Counts records grouped by {g_c}."}

        if not metric_match:
            # pick first numeric non-id column in any table
            for t in tables:
                for c in t["columns"]:
                    if ("INT" in c["type"] or "REAL" in c["type"]) and not c["name"].endswith("_id"):
                        metric_match = (t["name"], c["name"])
                        break
                if metric_match:
                    break

        if metric_match:
            m_t, m_c = metric_match
            join_sql = ""
            if g_t != m_t:
                jk = _find_join_path(m_t, g_t, rels, tables)
                if jk:
                    join_sql = f"JOIN {g_t} ON {m_t}.{jk} = {g_t}.{jk}\n"
            alias = f"{agg.lower()}_{m_c}"
            sql = (
                f"SELECT {g_t}.{g_c},\n"
                f"       ROUND({agg}({m_t}.{m_c}), 2) AS {alias}\n"
                f"FROM {m_t}\n"
                f"{join_sql}"
                f"GROUP BY {g_t}.{g_c}\n"
                f"ORDER BY {alias} DESC\n"
                f"LIMIT {limit};"
            )
            return {
                "sql": sql,
                "explanation": f"Computes {agg.lower()} of {m_c} grouped by {g_c}"
                + (f" (auto-joined {m_t} & {g_t})" if join_sql else "")
                + ".",
            }

    # Fallback: preview top rows of mentioned or first table
    target_t = tables[0]["name"]
    for t in tables:
        if t["name"] in low:
            target_t = t["name"]
            break
    sql = f"SELECT *\nFROM {target_t}\nLIMIT {limit};"
    return {"sql": sql, "explanation": f"Previewing rows from {target_t}."}


def get_sql_templates(schema: Dict[str, Any]) -> List[Dict[str, str]]:
    """Return 1-click SQL learning templates tailored to the active tables."""
    tables = schema.get("tables", [])
    rels = schema.get("relationships", [])
    if not tables:
        return []

    t0 = tables[0]["name"]
    templates = [
        {
            "label": f"Preview {t0}",
            "sql": f"SELECT *\nFROM {t0}\nLIMIT 20;",
        }
    ]

    if rels:
        r = rels[0]
        templates.append({
            "label": f"Join {r['from_table']} + {r['to_table']}",
            "sql": (
                f"SELECT a.*, b.*\n"
                f"FROM {r['from_table']} a\n"
                f"JOIN {r['to_table']} b ON a.{r['column']} = b.{r['column']}\n"
                f"LIMIT 25;"
            ),
        })

    # Add Group By & Window templates if orders/customers/products style columns exist
    t_names = {t["name"] for t in tables}
    if {"orders", "customers"}.issubset(t_names):
        templates.extend([
            {
                "label": "Revenue by Region",
                "sql": (
                    "SELECT c.region,\n"
                    "       COUNT(o.order_id) AS orders,\n"
                    "       ROUND(SUM(o.revenue), 2) AS total_revenue\n"
                    "FROM orders o\n"
                    "JOIN customers c ON o.customer_id = c.customer_id\n"
                    "GROUP BY c.region\n"
                    "ORDER BY total_revenue DESC;"
                ),
            },
            {
                "label": "Monthly Revenue Trend",
                "sql": (
                    "SELECT strftime('%Y-%m', order_date) AS month,\n"
                    "       ROUND(SUM(revenue), 2) AS monthly_revenue\n"
                    "FROM orders\n"
                    "GROUP BY month\n"
                    "ORDER BY month;"
                ),
            },
            {
                "label": "Top Customers (RANK)",
                "sql": (
                    "SELECT c.customer_name,\n"
                    "       c.tier,\n"
                    "       ROUND(SUM(o.revenue), 2) AS total_spend,\n"
                    "       RANK() OVER (ORDER BY SUM(o.revenue) DESC) AS spend_rank\n"
                    "FROM orders o\n"
                    "JOIN customers c ON o.customer_id = c.customer_id\n"
                    "GROUP BY c.customer_id, c.customer_name, c.tier\n"
                    "ORDER BY spend_rank;"
                ),
            },
        ])

    return templates


def explain_sql_plain_english(sql: str) -> str:
    """Translate a SQL SELECT/WITH query into a plain-English step-by-step explanation."""
    cleaned = re.sub(r"\s+", " ", sql.strip().rstrip(";"))
    if not cleaned:
        raise ValueError("Enter a SQL query first to explain it.")

    parts: List[str] = []
    from_m = re.search(r"\bFROM\s+([a-zA-Z0-9_]+)", cleaned, re.IGNORECASE)
    if from_m:
        parts.append(f"Reads data from the '{from_m.group(1)}' table")

    joins = re.findall(r"\bJOIN\s+([a-zA-Z0-9_]+)", cleaned, re.IGNORECASE)
    if joins:
        parts.append(f"joins it with {', '.join(repr(j) for j in joins)}")

    where_m = re.search(
        r"\bWHERE\s+(.+?)(?=\bGROUP BY\b|\bHAVING\b|\bORDER BY\b|\bLIMIT\b|$)",
        cleaned,
        re.IGNORECASE,
    )
    if where_m:
        parts.append(f"filters rows where {where_m.group(1).strip()}")

    aggs = re.findall(r"\b(SUM|AVG|COUNT|MIN|MAX)\s*\(([^)]+)\)", cleaned, re.IGNORECASE)
    if aggs:
        agg_txt = ", ".join(f"{fn.upper()} of {col.strip()}" for fn, col in aggs[:3])
        parts.append(f"calculates {agg_txt}")

    if re.search(r"\bRANK\s*\(\s*\)\s+OVER\b", cleaned, re.IGNORECASE):
        parts.append("assigns a ranking with RANK() OVER")

    grp_m = re.search(
        r"\bGROUP BY\s+(.+?)(?=\bHAVING\b|\bORDER BY\b|\bLIMIT\b|$)",
        cleaned,
        re.IGNORECASE,
    )
    if grp_m:
        parts.append(f"groups results by {grp_m.group(1).strip()}")

    ord_m = re.search(r"\bORDER BY\s+(.+?)(?=\bLIMIT\b|$)", cleaned, re.IGNORECASE)
    if ord_m:
        order_str = ord_m.group(1).strip()
        dir_txt = "highest first" if "DESC" in order_str.upper() else "lowest/A–Z first"
        parts.append(f"sorts by {re.sub(r'\\b(ASC|DESC)\\b', '', order_str, flags=re.IGNORECASE).strip()} ({dir_txt})")

    lim_m = re.search(r"\bLIMIT\s+(\d+)", cleaned, re.IGNORECASE)
    if lim_m:
        parts.append(f"returns up to {lim_m.group(1)} row(s)")

    if not parts:
        return "Runs a read-only SQL query and returns the matching rows."
    return "This query " + ", ".join(parts) + "."
