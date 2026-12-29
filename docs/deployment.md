# Clearline Deployment Runbook (`v1.0.5`)

## 1. Backend API + PostgreSQL on Render (`render.yaml`)
- **Service:** `clearline-api` (`rootDir: backend`, Python `3.12.7`).
- **Build:** `pip install --require-hashes -r requirements.txt` (zero Pillow/ReportLab; zero CVEs).
- **Start:** `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
- **Health check:** `/health` (liveness) and `/ready` (executes `SELECT 1` on PostgreSQL).
- **Required env vars:** `ENV=production`, `DATABASE_URL`, `JWT_SECRET` (32+ chars), `CRON_SECRET` (32+ chars), `CORS_ORIGINS` (exact Vercel origin), `FRONTEND_URL`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`.
- **Storage:** `STORAGE_BACKEND=auto` stores receipts durably in PostgreSQL `receipt_blobs` unless all four `S3_*` variables are provided. `local` storage is forbidden when `ENV=production`.
- **Billing & Email:** Optional `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*`, and `RESEND_API_KEY`. Webhooks fail closed (`HTTP 400`) when `STRIPE_WEBHOOK_SECRET` is unset.

## 2. Frontend on Vercel (`frontend/`)
- Set Project **Root Directory** to `frontend` (for automatic Git-push deploys) or deploy via CLI (`cd frontend && vercel --prod --yes`).
- Configure **build-time** env vars before building:
  - `NEXT_PUBLIC_API_URL=https://clearline-api.onrender.com`
  - `NEXT_PUBLIC_SITE_URL=https://clearline-saas-blush.vercel.app`
- After assigning a custom domain, add it to Render `CORS_ORIGINS` and `FRONTEND_URL`.

## 3. Self-Hosted Docker Compose (`docker-compose.yml`)
- Docker Compose automatically interpolates variables from the root `.env` file (no `env_file:` directive needed).
- Copy `.env.example` → `.env`, replace `POSTGRES_PASSWORD`, `JWT_SECRET`, and `CRON_SECRET` (fail-fast `:?` guards), then run:
  ```bash
  docker compose up --build
  ```
- Postgres binds strictly to `127.0.0.1:5432:5432`. The `api` container runs `alembic upgrade head` automatically before starting `uvicorn`.
- `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL` are passed only as `web.build.args`; changing them requires rebuilding `web`.

## 4. Daily Renewal & Trial Alert Cron (`.github/workflows/daily-alerts.yml`)
- Schedule: `0 8 * * *` (08:00 UTC daily) + `workflow_dispatch`.
- Calls `POST <BACKEND_URL>/api/v1/internal/run-alerts` with header `X-Cron-Secret: ${{ secrets.CRON_SECRET }}`.
- Route is authenticated via `secrets.compare_digest` and hidden from the public OpenAPI schema (`include_in_schema=False`). Deduplication is enforced by `alert_logs.idempotency_key`.
