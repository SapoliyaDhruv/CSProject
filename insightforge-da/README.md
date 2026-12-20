# InsightForge DA — Automated Insights, Segments & What-If Simulator

A standalone Data Analytics platform that takes clean CSV, Excel, or JSON datasets (such as exports from **DataForge DA**) and automatically discovers:
1. **Executive Conclusions & Key Drivers** (Random Forest feature importance, Pareto 80/20 concentration, time trends, and Isolation Forest anomaly detection).
2. **Segment Explorer** (K-Means clustering + 2D PCA visual map + plain-English segment profiles).
3. **What-If Simulator** (Interactive sliders & dropdowns to predict outcomes vs. dataset baseline).

## Running Locally
- **Backend (port 8001):**
  ```powershell
  cd p:\Study\Project\insightforge-da\backend
  .\.venv\Scripts\uvicorn.exe app.main:app --port 8001
  ```
- **Frontend (port 3001):**
  ```powershell
  cd p:\Study\Project\insightforge-da\frontend
  npm run dev
  ```
Open `http://localhost:3001`.
