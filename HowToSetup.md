# Clearline — Setup & Deployment Guide

This guide covers deploying Clearline (`clearline-saas`) either on a **fresh Ubuntu 22.04/24.04 VPS** or via **Docker Compose**, logging in with the pre-seeded demo account, and customizing brand identity.

> **Note for Vibe96 ZIP buyers:** Inside the submission ZIP, `frontend/` is named `Next.js Web/` and `backend/` is named `FastAPI API/`. If running directly from the ZIP archive, update the `cd` paths (and `build.context` in `docker-compose.yml`) accordingly.

---

## Option A: Fresh Ubuntu VPS Deployment (Node 22, Python 3.12, PostgreSQL 16)

### 1. Install system runtimes & PostgreSQL
```bash
sudo apt-get update && sudo apt-get install -y \
  curl git build-essential libpq-dev postgresql postgresql-contrib openssl

# Install Python 3.12 + uv (if not already provided by your Ubuntu release)
sudo apt-get install -y python3.12 python3.12-venv python3-pip
curl -LsSf https://astral.sh/uv/install.sh | sh
source "$HOME/.local/bin/env"

# Install Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version && python3.12 --version
```

### 2. Create the PostgreSQL database & apply schema + seed
```bash
sudo -u postgres psql <<'SQL'
CREATE USER clearline WITH PASSWORD 'REPLACE_WITH_STRONG_DB_PASSWORD';
CREATE DATABASE clearline_saas OWNER clearline;
GRANT ALL PRIVILEGES ON DATABASE clearline_saas TO clearline;
SQL

export DATABASE_URL="postgresql://clearline:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/clearline_saas"

# Initialize all tables, constraints, and indexes (stamped at Alembic revision 0002_receipts_and_index_cleanup)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql

# Optional: load demo household, subscriptions, warranties (with receipt PNGs), and documents
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seed.sql
```

### 3. Configure environment variables
Copy the single root `.env.example` to `.env` and populate production secrets:
```bash
cp .env.example .env
openssl rand -hex 32   # use output for JWT_SECRET
openssl rand -hex 32   # use a separate output for CRON_SECRET
```
Key production values inside `.env`:
- `DATABASE_URL=postgresql+asyncpg://clearline:REPLACE_WITH_STRONG_DB_PASSWORD@127.0.0.1:5432/clearline_saas`
- `ENV=production`
- `CORS_ORIGINS=https://your-web-domain.com`
- `FRONTEND_URL=https://your-web-domain.com`
- `COOKIE_SECURE=true` (requires HTTPS; set `false` only for plain `http://localhost` dev)
- `COOKIE_SAMESITE=lax` (use `none` if frontend and API are on different registrable domains)
- `STORAGE_BACKEND=auto` (defaults to durable PostgreSQL `receipt_blobs`; set `S3_*` vars to store receipts in Cloudflare R2 / AWS S3 instead)
- `NEXT_PUBLIC_API_URL=https://api.your-web-domain.com`
- `NEXT_PUBLIC_SITE_URL=https://your-web-domain.com`

### 4. Start the FastAPI Backend (`:8000`)
```bash
cd backend
uv venv .venv --python 3.12
uv pip install --python .venv/bin/python -r requirements.txt
set -a && source ../.env && set +a

# Idempotent migration check (no-op if schema.sql already stamped 0002)
.venv/bin/alembic upgrade head

# Run production server (place behind Nginx/Caddy with TLS in production)
.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2
```
Verify readiness:
```bash
curl -fsS http://127.0.0.1:8000/health
curl -fsS http://127.0.0.1:8000/ready
```

### 5. Build & Start the Next.js Frontend (`:3000`)
In a second terminal (or managed via `systemd` / `pm2`):
```bash
cd frontend
set -a && source ../.env && set +a
npm ci
npm run build
npm run start -- -H 0.0.0.0 -p 3000
```

### 6. Schedule Daily Renewal Alerts (Optional Cron)
Add a daily cron entry on the VPS (or use the included `.github/workflows/daily-alerts.yml` workflow):
```bash
0 8 * * * curl --fail --silent --show-error -X POST http://127.0.0.1:8000/api/v1/internal/run-alerts -H "X-Cron-Secret: YOUR_CRON_SECRET" >> /var/log/clearline-alerts.log 2>&1
```

---

## Option B: Docker Compose (Fastest Local / Self-Hosted Setup)

1. Copy `.env.example` to `.env` and set strong values for `JWT_SECRET`, `CRON_SECRET`, and (optionally) `POSTGRES_PASSWORD`:
   ```bash
   cp .env.example .env
   ```
2. Build and start PostgreSQL 16, FastAPI (`:8000`), and Next.js (`:3000`):
   ```bash
   docker compose up --build
   ```
   - `postgres` automatically executes `database/schema.sql` and `database/seed.sql` on first volume initialization.
   - `api` waits until `postgres` is healthy, runs `alembic upgrade head`, and exposes `http://localhost:8000` (`/health`, `/ready`).
   - `web` waits until `api` is healthy and serves `http://localhost:3000`.
3. Tear down (add `-v` to wipe the database volume and re-run init SQL):
   ```bash
   docker compose down -v
   ```

---

## First Login Steps (Demo Account)

1. Open the app in your browser (`http://localhost:3000/login` locally, or `https://clearline-saas-blush.vercel.app/login` on the hosted demo).
2. Sign in using the seeded demo credentials:
   - **Email:** `demo@clearline.example`
   - **Password:** `ClearlineDemo2026!`
3. Once redirected to `/app`:
   - Inspect the **Action Required — Deadline Timeline** showing the urgent **5-day free-trial cutoff**, upcoming subscriptions, active warranties, and expiring documents.
   - Click **Claim PDF** on **MacBook Pro 14" M4** or **Breville Dual Boiler** to download a generated ReportLab warranty claim packet (`%PDF-`).
   - Open **Billing & Export** (`/app/billing`) and click **Download Archive** to export `vault.json`, CSV tables, and stored receipt PNGs inside one ZIP file.
4. To test the **Free Starter 5-item server-side cap**, sign out and create a new account at `/register`.

> **Security reminder:** Delete or rotate `demo@clearline.example` before opening a production deployment to paying customers.

---

## Customizing Branding (Name, Logo & Colors)

Update these exact files to rebrand Clearline for your product:

| What to Change | File Path |
| --- | --- |
| Brand wordmark & geometric SVG monogram | `frontend/src/components/brand/ClearlineLogo.tsx` |
| Browser favicon / app icon | `frontend/src/app/icon.svg` |
| OpenGraph social preview card (`1200×630`) | `frontend/src/app/opengraph-image.tsx` |
| Page titles, metadata & canonical site URL | `frontend/src/app/layout.tsx`, `frontend/src/app/sitemap.ts`, `frontend/src/app/robots.ts` |
| Design system color palette & font tokens | `frontend/tailwind.config.ts` and `frontend/src/app/globals.css` |
| Urgency status badge colors | `frontend/src/components/ui/StatusBadge.tsx` |
| Legal pages (Privacy, Terms, Security) | `frontend/src/app/privacy/page.tsx`, `frontend/src/app/terms/page.tsx`, `frontend/src/app/security/page.tsx` |
| Warranty Claim PDF brand colors & footer copy | `backend/app/pdf_generator.py` |
| FastAPI service title & email sender defaults | `backend/app/main.py`, `backend/app/config.py` |
