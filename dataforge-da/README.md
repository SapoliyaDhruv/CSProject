# DataForge DA — Automated CSV Preprocessing & EDA Studio

A full-stack Data Analytics platform built with **Next.js (React + Tailwind CSS)** and **FastAPI (Python + Pandas + Scikit-learn)**. Upload any raw, messy CSV file, inspect its Data Quality Score and visual diagnostics, apply one-click Smart Auto-Clean or granular column-level transformations, and download fresh **Analysis-Ready** or **ML-Ready** CSVs along with a reproducible Python script.

## Features
- **Smart CSV Ingestion:** Auto-detects file encoding (`utf-8`, `latin-1`, `cp1252`) and delimiters (`,`, `;`, `\t`, `|`).
- **Data Health Audit & Quality Score (0–100):** Live score tracking completeness, uniqueness, type consistency, and outliers.
- **Visual Diagnostics:** Missing value charts, numeric histograms, top categorical distributions, and correlation matrix.
- **Modular Cleaning Studio + Undo/Reset:**
  - 1-Click **Smart Auto-Clean**
  - `snake_case` header standardization, duplicate removal, whitespace trimming
  - Currency (`$1,250.50`) & percentage (`15%`) string parsing
  - Missing value imputation (Auto, Mean, Median, Mode, KNN, FFill/BFill, Constant, Drop Rows)
  - Outlier handling (IQR / Z-Score, Cap or Remove)
  - Date parsing + feature extraction (`year`, `month`, `day`)
  - Categorical encoding (One-Hot / Label) & Numeric scaling (Standard / MinMax / Robust)
- **Dual Export Modes + Reproducible Code:**
  - **Analysis-Ready CSV** (human-readable for Power BI, Tableau, Excel, SQL)
  - **ML-Ready CSV** (encoded & scaled)
  - **Python Script (`clean_pipeline.py`)** reproducing every step

## Running Locally

### 1. Backend (FastAPI)
```powershell
cd p:\Study\Project\dataforge-da\backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend (Next.js)
```powershell
cd p:\Study\Project\dataforge-da\frontend
npm run dev
```

Open http://localhost:3000 in your browser.
