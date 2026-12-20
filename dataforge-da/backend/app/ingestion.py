import csv
import io
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import chardet
import pandas as pd


def list_excel_sheets(content: bytes) -> List[str]:
    """Return sheet names for an uploaded Excel workbook."""
    excel = pd.ExcelFile(io.BytesIO(content))
    return [str(s) for s in excel.sheet_names]


def parse_csv_bytes(content: bytes, filename: str) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Parse raw CSV bytes with automatic encoding and delimiter detection."""
    if not content:
        raise ValueError("Uploaded file is empty.")

    detected = chardet.detect(content[:100_000])
    encoding = detected.get("encoding") or "utf-8"

    text = None
    for enc in [encoding, "utf-8", "utf-8-sig", "cp1252", "latin-1"]:
        try:
            text = content.decode(enc)
            encoding = enc
            break
        except (UnicodeDecodeError, LookupError):
            continue

    if text is None:
        raise ValueError("Unable to decode file with supported text encodings.")

    sample = "\n".join(text.splitlines()[:20])
    delimiter = ","
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ","

    df = pd.read_csv(io.StringIO(text), sep=delimiter)

    if df.empty and len(df.columns) == 0:
        raise ValueError("CSV contains no columns or data.")

    meta = {
        "filename": filename,
        "format": "csv",
        "encoding": encoding,
        "delimiter": delimiter,
        "file_size_bytes": len(content),
    }
    return df, meta


def parse_uploaded_bytes(
    content: bytes, filename: str, sheet_name: Optional[str] = None
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Parse CSV, Excel (.xlsx/.xls), or JSON bytes into a DataFrame."""
    if not content:
        raise ValueError("Uploaded file is empty.")

    ext = Path(filename).suffix.lower()

    if ext in (".xlsx", ".xls"):
        excel = pd.ExcelFile(io.BytesIO(content))
        sheets = [str(s) for s in excel.sheet_names]
        chosen = sheet_name if sheet_name in sheets else sheets[0]
        df = excel.parse(chosen)
        if df.empty and len(df.columns) == 0:
            raise ValueError(f"Excel sheet '{chosen}' contains no data.")
        return df, {
            "filename": filename,
            "format": "excel",
            "sheet_name": chosen,
            "sheets": sheets,
            "encoding": "binary",
            "delimiter": "n/a",
            "file_size_bytes": len(content),
        }

    if ext == ".json":
        text = content.decode("utf-8", errors="replace")
        df = pd.read_json(io.StringIO(text))
        if df.empty and len(df.columns) == 0:
            raise ValueError("JSON file contains no tabular data.")
        return df, {
            "filename": filename,
            "format": "json",
            "encoding": "utf-8",
            "delimiter": "n/a",
            "file_size_bytes": len(content),
        }

    return parse_csv_bytes(content, filename)
