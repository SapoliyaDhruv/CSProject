import io
from pathlib import Path
from typing import Any, Dict, Tuple

import pandas as pd


def parse_file_bytes(content: bytes, filename: str) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Parse CSV, Excel, or JSON bytes into a clean DataFrame."""
    if not content:
        raise ValueError("Uploaded file is empty.")

    ext = Path(filename).suffix.lower()
    if ext in (".xlsx", ".xls"):
        df = pd.read_excel(io.BytesIO(content))
    elif ext == ".json":
        df = pd.read_json(io.StringIO(content.decode("utf-8", errors="replace")))
    else:
        text = content.decode("utf-8", errors="replace")
        df = pd.read_csv(io.StringIO(text), sep=None, engine="python")

    if df.empty or len(df.columns) == 0:
        raise ValueError("File contains no tabular data.")

    return df, {
        "filename": filename,
        "rows": int(df.shape[0]),
        "columns": int(df.shape[1]),
    }
