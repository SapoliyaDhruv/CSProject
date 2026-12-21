# InsightForge DA — Automated Insights, Segments & What-If Simulator

**Live Frontend:** https://insightforge-da.vercel.app

A standalone Data Analytics & Decision Intelligence platform built with **Next.js (TypeScript + Tailwind CSS + Recharts)** and **FastAPI (Python + Pandas + Scikit-learn + SciPy)**. Designed as the analytical companion to **DataForge DA**: upload any clean CSV, Excel, or JSON dataset to uncover statistically verified drivers, customer segments, anomalies, and run What-If & Goal-Seek simulations.

## Architecture

```mermaid
flowchart LR
  U[User Browser] --> FE[Next.js Frontend on Vercel]
  FE -->|/api/* proxy| BE[FastAPI Backend]
  BE --> INS[Insights Engine: RF Drivers, p-values, Pareto, Trend + Forecast]
  BE --> MOD[Model Leaderboard: Linear/Logistic, RF, GB, HistGB]
  BE --> SEG[Segment Explorer: K-Means + Silhouette + 2D PCA]
  BE --> SIM[Simulator: Uncertainty Intervals, Waterfall, Goal-Seek, Batch CSV]
  BE --> QA[Ask Your Data Q&A + Executive HTML Report]
```

## Key Features
- **Model Comparison Leaderboard:** Benchmarks Linear/Logistic Regression, Random Forest, Gradient Boosting, and HistGradientBoosting with Cross-Validation and automatically powers the simulator with the best model.
- **Statistical Significance (`p-value`) & Sanity Checks:** Runs Pearson & ANOVA `p-value` tests (`p < 0.05` verified badge) and warns on small sample sizes or potential data leakage.
- **Time-Series Trend & 3-Period Forecast:** Automatically detects date columns, computes growth %, and projects the next 3 periods.
- **Ask Your Data (Q&A):** Ask plain-English questions (e.g., `"average revenue by region"`) to get an instant answer and bar chart.
- **Segment Explorer:** K-Means clustering with Silhouette Score (`★` marks optimal `k`), 2D PCA visual map, and plain-English group profile cards.
- **What-If Simulator, Goal-Seek & Batch Scoring:** Predict outcomes with uncertainty ranges (`lower`–`upper`), feature impact waterfall charts, Scenario A vs. B comparison, Counterfactual Goal-Seek, and Batch CSV scoring.
- **Executive HTML Report:** One-click print/PDF-ready report summarizing conclusions, model accuracy, drivers, and segments.

## Running Locally

### 1. Backend (FastAPI — port 8001)
```powershell
cd p:\Study\Project\insightforge-da\backend
.\.venv\Scripts\uvicorn.exe app.main:app --port 8001
```

### 2. Frontend (Next.js — port 3001)
```powershell
cd p:\Study\Project\insightforge-da\frontend
npm run dev
```

Open `http://localhost:3001`.
