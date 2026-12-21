# QueryCraft DA — Plain-English to SQL & BI Studio

**Live App:** https://querycraft-da.vercel.app

A full-stack SQL & Business Intelligence Analytics Studio built with **Next.js (TypeScript + Tailwind CSS + Recharts)** and **FastAPI (Python `sqlite3` + Pandas + OpenPyXL)**. Upload one or more CSV, Excel, or JSON files into an isolated in-memory SQLite database, ask questions in plain English to generate editable SQL, run multi-table `JOIN`s and window functions, auto-chart results, and pin insights to a mini BI dashboard.

## Architecture

```mermaid
flowchart LR
  U[User Browser] --> FE[Next.js SQL Studio]
  FE -->|/api/* proxy| BE[FastAPI Backend]
  BE --> ING[Multi-Table Loader: CSV / Excel / JSON -> SQLite]
  BE --> NL[Plain-English to SQL Translator + Templates]
  BE --> SQL[Read-Only Safe SQL Executor: JOINs, CTEs, Window Functions]
  BE --> EXP[CSV / Excel Export + Saved .sql Script]
```

## Running Locally
- **Backend (port 8002):**
  ```powershell
  cd p:\Study\Project\querycraft-da\backend
  .\.venv\Scripts\uvicorn.exe app.main:app --port 8002
  ```
- **Frontend (port 3002):**
  ```powershell
  cd p:\Study\Project\querycraft-da\frontend
  npm run dev
  ```
Open `http://localhost:3002`.
