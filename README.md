# SiteScan — Disaster Intelligence Platform

SiteScan is an AI-assisted decision-support web application designed to help humanitarian coordinators assess building damage from pre- and post-disaster satellite image pairs.

> **Responsible Use Notice:** SiteScan is strictly a decision-support tool. Automated or Demo Mode predictions **never replace ground verification** by trained structural engineers or humanitarian field teams.

---

## Architecture

- **Frontend (Live)**: React, Vite, TypeScript, Tailwind CSS v4 (dark midnight navy & light themes), React Router, Leaflet (`CRS.Simple` pixel space + WGS84 basemap when true bounds are supplied), and Recharts.
- **API Server (Live in workspace)**: Node.js Express (`server.ts`) providing `/api/health`, `/api/auth/*` (HMAC-SHA256 JWT + `scrypt` password hashing + RBAC), `/api/samples`, `/api/model/metrics`, `/api/assessments/predict` (magic-byte, MIME, size, and dimension validation), `/api/batch/*`, and `/api/reports/:id/export/{csv,geojson,json}`.
- **Python / ML Reference Stack (`/backend`, `/ml`)**: Production-structured FastAPI + Pydantic + SQLAlchemy (SQLite/PostgreSQL-ready) backend and PyTorch **Siamese ResNet34 U-Net** training, evaluation, and inference scripts for the xBD (xView2) dataset.

---

## Demo Mode & Honesty Policy

When trained PyTorch xBD weights are not loaded (`MODEL_WEIGHTS_PATH` unset):
1. SiteScan runs in a clearly labeled **Demo Mode** across the UI and all exported reports.
2. **Model Performance** metrics explicitly display **"Not yet evaluated"** instead of fabricated F1/IoU scores or confusion matrices.
3. Un-georeferenced imagery opens strictly inside a Leaflet `CRS.Simple` **image-coordinate workspace** in pixels — latitude and longitude are never invented.

---

## Local Development

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`. When `DEMO_MODE=true` (local use only), seeded demo accounts are available on the sign-in screen:
- **Admin**: `admin@sitescan.local`
- **Coordinator**: `coord@sitescan.local`

Disable `DEMO_MODE` and configure `JWT_SECRET` (32+ random characters) before any shared or production deployment.

---

## Training & Evaluating the PyTorch Model (xBD)

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt

# 1. Train Siamese ResNet34 U-Net
python ml/train.py --data-dir /data/xbd/train --out-dir checkpoints --epochs 40

# 2. Evaluate on held-out xBD test split (generates verified JSON metrics)
python ml/evaluate.py --weights checkpoints/siamese_resnet34_best.pt --data-dir /data/xbd/test --out data/eval_metrics.json

# 3. Launch PostgreSQL + FastAPI + Web via Docker Compose
docker compose up --build
```

---

## Key API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, mode (`demo` / `model`), store connectivity |
| `POST` | `/api/auth/login` | Authenticate user and issue expiring Bearer JWT |
| `GET` | `/api/samples` | Retrieve bundled pre/post satellite pairs |
| `GET` | `/api/model/metrics` | Return verified evaluation metrics or `"Not yet evaluated"` |
| `POST` | `/api/assessments/predict` | Validate pair and generate building damage assessment |
| `GET` | `/api/reports/:id/export/:fmt` | Download `csv`, `geojson`, or `json` with disclaimers |
| `POST` | `/api/batch/jobs` | Create batch assessment queue (pause, resume, retry supported) |
| `PUT` | `/api/settings` | Update default thresholds & retention policy (**Admin only**) |

---

## Limitations & Responsible Use

- Overhead optical satellites cannot reliably detect interior structural damage, foundation undermining, or side-wall cracking.
- Cloud cover, smoke plumes, steep off-nadir angles, and shadow occlusion degrade detection reliability — low-confidence buildings are flagged **"Review Recommended"**.
- Models trained on one disaster type (e.g., earthquakes) frequently experience domain shift when applied to others (e.g., hurricanes or floods).
- Always pair SiteScan outputs with local knowledge, ground reconnaissance, and official civil-protection advisories.
