# Clearline — Setup Guide

**Path Mapping:** GitHub repo uses `backend/` and `frontend/`. The submission ZIP uses `FastAPI API/` and `Next.js Web/` (`docker-compose.yml` inside the ZIP is pre-set to those contexts).

**Prerequisites:** `Python 3.12`, `Node 22` (`>=22` enforced in `package.json`), `PostgreSQL 16`.

## Target A: Ubuntu VPS (Manual Setup)
1. **Install runtimes & PostgreSQL 16:**
   ```bash
   sudo apt-get update && sudo apt-get install -y curl git build-essential libpq-dev postgresql openssl python3.12 python3.12-venv python3-pip
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
   ```
2. **Create database (`createdb`):**
   ```bash
   sudo -u postgres createuser --pwprompt clearline
   sudo -u postgres createdb --owner=clearline clearline_saas
   ```
3. **Copy `.env.example` to `.env` & generate secrets:**
   ```bash
   cp .env.example .env
   openssl rand -hex 32   # set JWT_SECRET (min 32 chars; prod rejects placeholders)
   openssl rand -hex 32   # set CRON_SECRET (min 32 chars; prod rejects placeholders)
   ```
   Set `DATABASE_URL=postgresql+asyncpg://clearline:<PW>@127.0.0.1:5432/clearline_saas`, `ENV=production`, `CORS_ORIGINS=https://your-domain.com`, `FRONTEND_URL=https://your-domain.com`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax` (or `none` cross-site), `NEXT_PUBLIC_API_URL`, and `NEXT_PUBLIC_SITE_URL`.
4. **Apply database schema** (either standalone SQL or Alembic equivalent):
   ```bash
   psql "postgresql://clearline:<PW>@127.0.0.1:5432/clearline_saas" -v ON_ERROR_STOP=1 -f database/schema.sql
   # Equivalent via Alembic: (cd backend && .venv/bin/alembic upgrade head)
   # Dev-only sample rows (NEVER run in production):
   # psql "postgresql://clearline:<PW>@127.0.0.1:5432/clearline_saas" -v ON_ERROR_STOP=1 -f database/seed.sql
   ```
5. **Start FastAPI (`:8000`):**
   ```bash
   cd backend   # or "FastAPI API" in ZIP
   python3.12 -m venv .venv && .venv/bin/pip install --require-hashes -r requirements.lock
   set -a && source ../.env && set +a
   .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2
   ```
6. **Start Next.js (`:3000`):**
   ```bash
   cd frontend  # or "Next.js Web" in ZIP
   set -a && source ../.env && set +a
   npm ci && npm run build && npm start -- -H 0.0.0.0 -p 3000
   ```
Check health: `curl -fsS http://127.0.0.1:8000/ready`.
Optional daily alerts cron: `0 8 * * * curl -fsS -X POST http://127.0.0.1:8000/api/v1/internal/run-alerts -H "X-Cron-Secret: $CRON_SECRET"`.

## Target B: Docker Compose
1. Copy `.env.example` to `.env` and set the required fail-fast variables: `POSTGRES_PASSWORD`, `JWT_SECRET`, and `CRON_SECRET` (no weak defaults).
   - Note: `docker-compose.yml` overrides `.env.example`'s `DATABASE_URL` inside the `api` container to target the internal service host `postgres`.
   - Postgres binds strictly to `127.0.0.1:5432:5432`.
   - The `api` container runs `alembic upgrade head` automatically before starting `uvicorn` (single schema authority — no `docker-entrypoint-initdb.d` collision).
2. Launch:
   ```bash
   docker compose up --build
   ```
   Web: `http://localhost:3000` · API: `http://localhost:8000/ready`.

## Demo Login & Branding Files
- **Demo login:** Open `/login` (`https://clearline-saas-blush.vercel.app/login`) and sign in as `demo@clearline.example` using the password provided in the reviewer submission portal. `database/seed.sql` is dev-only and never auto-loaded in production.
- **Branding customization** (under `frontend/` or `Next.js Web/`):
  - Logo SVG: `src/components/brand/ClearlineLogo.tsx`
  - Favicon & OG image: `src/app/icon.svg`, `src/app/opengraph-image.tsx`
  - Palette & typography: `tailwind.config.ts`, `src/app/globals.css`, `src/components/ui/StatusBadge.tsx`
  - SEO / canonical metadata: `src/app/layout.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`
  - Legal pages: `src/app/{privacy,terms,security}/page.tsx`
  - Claim PDF branding: `backend/app/pdf_generator.py` (`FastAPI API/app/pdf_generator.py`)
