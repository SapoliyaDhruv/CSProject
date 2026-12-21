# DataForge DA — Automated Data Preprocessing & EDA Studio

**Live App:** https://dataforge-da.vercel.app  
**API Health:** https://dataforge-da-api.onrender.com/api/health

A full-stack Data Analytics platform built with **Next.js (TypeScript + Tailwind CSS + Recharts)** and **FastAPI (Python + Pandas + Scikit-learn + OpenPyXL)**. Upload any messy CSV, Excel, or JSON file, inspect its Data Health Score and deep column stats, apply 1-click or plain-English cleaning, validate rules, and export fresh datasets alongside reproducible Python/Jupyter code.

## Architecture

```mermaid
flowchart LR
  U[User Browser] --> FE[Next.js Frontend on Vercel]
  FE -->|/api/* proxy| BE[FastAPI Backend on Render]
  BE --> ING[Ingestion: CSV / Excel / JSON]
  BE --> PROF[Profiler: Health Score, Skew/Kurtosis, PII]
  BE --> CLN[Cleaner: Auto-Clean, NL, Impute, Outliers, Mask PII]
  BE --> VAL[Validator: Not-Null, Unique, Range, Regex]
  BE --> EXP[Exporter: CSV, XLSX, JSON, HTML Report, .py, .ipynb]
```

## Key Features
- **Multi-Format Ingestion:** Auto-detects CSV encoding (`utf-8`, `latin-1`, `cp1252`) & delimiters (`,`, `;`, `\t`, `|`), plus Excel (`.xlsx`/`.xls` with multi-sheet picker) and JSON.
- **Data Health Score (`0–100`) & Deep Column Profiling:** Click any column for skewness, kurtosis, `Q1/Median/Q3`, PII flags, and top values.
- **1-Click Smart Auto-Clean & Smart Suggestions:** Fixes column names, extra spaces, currency/`%`, dates, duplicates, empty cells, and extreme values.
- **Plain-English Cleaning & Manual Tools:** Type instructions, override column types, mask PII, add formula columns, split text, encode, and scale.
- **Data Validation Rules:** Define `not_null`, `unique`, `range`, and `regex` rules with row-level violation reports.
- **Visual Diagnostics:** Missing-value pattern matrix, custom chart builder (Bar/Line/Scatter), Before vs. After comparison, outlier ranges, and correlation matrix.
- **Reproducible Exports:** Analysis-Ready & ML-Ready CSV/Excel/JSON, print/PDF-ready HTML Audit Report, `.py` script, `.ipynb` Jupyter Notebook, and `pipeline.json` import/export.

## Running Locally

### 1. Backend (FastAPI — port 8000)
```powershell
cd p:\Study\Project\dataforge-da\backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend (Next.js — port 3000)
```powershell
cd p:\Study\Project\dataforge-da\frontend
npm run dev
```

Open `http://localhost:3000`.
