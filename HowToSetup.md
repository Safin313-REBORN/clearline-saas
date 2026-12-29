# Clearline — Setup Guide

> **Folder names:** Git repo uses `frontend/` and `backend/`. The submission ZIP renames them to `Next.js Web/` and `FastAPI API/` (with `docker-compose.yml` pre-configured for those paths inside the ZIP).

## Option A: Ubuntu VPS (Node 20+, Python 3.12, PostgreSQL 16)

### 1. Install runtimes & PostgreSQL
```bash
sudo apt-get update && sudo apt-get install -y curl git build-essential libpq-dev postgresql openssl python3.12 python3.12-venv python3-pip
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
```

### 2. Create database & load schema
```bash
sudo -u postgres psql -c "CREATE USER clearline WITH PASSWORD 'CHANGE_ME_STRONG_PW';"
sudo -u postgres psql -c "CREATE DATABASE clearline_saas OWNER clearline;"
export DATABASE_URL="postgresql://clearline:CHANGE_ME_STRONG_PW@127.0.0.1:5432/clearline_saas"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
# Dev/staging only (NEVER auto-load in production):
# psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
```

### 3. Configure `.env`
```bash
cp .env.example .env
openssl rand -hex 32   # JWT_SECRET (min 32 chars; startup fails if weak in prod)
openssl rand -hex 32   # CRON_SECRET (min 32 chars; startup fails if weak in prod)
```
Set `DATABASE_URL=postgresql+asyncpg://...`, `ENV=production`, `CORS_ORIGINS=https://your-domain.com`, `FRONTEND_URL=https://your-domain.com`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax` (or `none` cross-site), `NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_SITE_URL`.

### 4. Run FastAPI (`:8000`) & Next.js (`:3000`)
```bash
# Backend (from backend/ or "FastAPI API/")
python3.12 -m venv .venv && .venv/bin/pip install --require-hashes -r requirements.lock
set -a && source ../.env && set +a
.venv/bin/alembic upgrade head   # idempotent no-op after schema.sql
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2

# Frontend (from frontend/ or "Next.js Web/")
set -a && source ../.env && set +a
npm ci && npm run build && npm run start -- -H 0.0.0.0 -p 3000
```
Health checks: `curl -fsS http://127.0.0.1:8000/health` and `curl -fsS http://127.0.0.1:8000/ready`.
Alerts cron: `0 8 * * * curl -fsS -X POST http://127.0.0.1:8000/api/v1/internal/run-alerts -H "X-Cron-Secret: $CRON_SECRET"`.

## Option B: Docker Compose
`docker-compose.yml` requires `POSTGRES_PASSWORD`, `JWT_SECRET`, and `CRON_SECRET` (fail-fast — no weak defaults) and binds Postgres strictly to `127.0.0.1:5432`. **`alembic upgrade head` in the API container is the single schema authority for Docker** (no `docker-entrypoint-initdb.d` collision).
```bash
cp .env.example .env
# Edit .env: set POSTGRES_PASSWORD, JWT_SECRET, CRON_SECRET
docker compose up --build
```
Web: `http://localhost:3000` · API: `http://localhost:8000/ready`.

## First Login (Demo Account)
Open `/login` (live: `https://clearline-saas-blush.vercel.app/login`) and sign in with `demo@clearline.example` using the password provided in the reviewer submission form. Click **Claim PDF** on a warranty to test ReportLab PDF export, or **Billing & Export → Download Archive** for ZIP export. Register at `/register` to test the Free Starter 5-item cap.

## Branding Customization
| Element | File (under `frontend/` or `Next.js Web/`) |
| --- | --- |
| Logo SVG & wordmark | `src/components/brand/ClearlineLogo.tsx` |
| Favicon & OG card | `src/app/icon.svg`, `src/app/opengraph-image.tsx` |
| Colors & fonts | `tailwind.config.ts`, `src/app/globals.css`, `src/components/ui/StatusBadge.tsx` |
| SEO & canonical URL | `src/app/layout.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts` |
| Legal pages | `src/app/{privacy,terms,security}/page.tsx` |
| Claim PDF colors | `backend/app/pdf_generator.py` (`FastAPI API/app/pdf_generator.py`) |
