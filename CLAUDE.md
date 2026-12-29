# CLAUDE.md — Clearline Architecture & Engineering Guide

## Project Summary
Clearline (`clearline-saas`) is a production full-stack B2C SaaS obligation ledger for tracking recurring subscriptions, free-trial cutoffs, product warranties/receipts, and critical document renewals without bank-credential linking.

## Repository Architecture Map
- `frontend/` *(packaged as `Next.js Web/` in submission ZIP)* — Next.js 15 App Router (TypeScript, Tailwind CSS v3.4, Zod v4, TanStack Query v5, Recharts, Lucide)
  - `src/app/` — Public marketing (`/`), auth (`/login`, `/sign-in`, `/register`), legal/trust (`/privacy`, `/terms`, `/security`), SEO (`robots.ts`, `sitemap.ts`, `opengraph-image.tsx`), and authenticated workspace (`/app`, `/app/subscriptions`, `/app/warranties`, `/app/documents`, `/app/alerts`, `/app/household`, `/app/billing`)
  - `src/components/marketing/` — Hero interactive ledger, leakage calculator, architecture showcase, pricing matrix, `LegalPageShell`, `Footer`
  - `src/components/app/` — Dashboard shell, `CashflowChart`, record CRUD drawer, receipt uploader
  - `src/components/auth/AuthScreen.tsx` — Unified Sign in / Create Account screen
  - `src/components/brand/ClearlineLogo.tsx` — Geometric SVG monogram logo
  - `src/components/ui/` — Design-system primitives (`Button`, `Card`, `StatusBadge`, `Modal`, `FormFields`, `StatePrimitives`)
  - `src/lib/` — Typed API client with silent 401 refresh (`api.ts`), auth context (`auth.tsx`), Zod schemas (`schemas.ts`), date/currency helpers (`date.ts`)
- `backend/` *(packaged as `FastAPI API/` in submission ZIP)* — FastAPI (Python 3.12, async SQLAlchemy 2.0, `asyncpg`, Alembic, Pydantic v2)
  - `app/main.py` — App factory, CORS allowlist, `SecurityHeadersMiddleware`, router mounting
  - `app/config.py` — Pydantic Settings (`STORAGE_BACKEND`, `REDIS_URL`, Stripe, Resend, cookie flags)
  - `app/database.py` — Async engine (`pool_size=10, max_overflow=15, pool_pre_ping=True`) & session factory
  - `app/models.py` — 10 SQLAlchemy tables (`users`, `households`, `household_members`, `subscriptions`, `warranties`, `receipt_blobs`, `documents`, `alert_logs`, `refresh_tokens`, `stripe_events`)
  - `app/schemas.py` — Strictly typed Pydantic v2 request (`extra="forbid"`) and response models
  - `app/security.py` — Argon2id hashing, HS256 JWT, SHA-256 refresh token hashing, Pillow-hardened magic-byte file validator, `SlidingWindowRateLimiter` (Redis + in-memory fallback)
  - `app/storage.py` — Pluggable durable receipt storage backend (`s3` via `boto3`, `db` via `receipt_blobs`, `local` dev-only)
  - `app/pdf_generator.py` — ReportLab 1-click Warranty Claim Packet PDF builder
  - `app/deps.py` — Auth guard, household RBAC scoping, Free-plan 5-item server-side enforcement
  - `app/routers/` — `health.py`, `auth.py`, `dashboard.py`, `subscriptions.py`, `warranties.py`, `documents.py`, `household.py`, `export.py`, `billing.py`, `alerts.py`
  - `alembic/versions/` — `0001_initial_schema.py`, `0002_durable_receipts_and_index_cleanup.py`
  - `tests/` — Pytest async suite backed by real PostgreSQL (`pgserver` locally, Postgres 16 service in CI)
- `database/` — Standalone SQL exports (`schema.sql` matching Alembic `0002`, `seed.sql` with demo user & receipt blobs)
- `docs/` — `api-reference.md`, `SQAT_SECURITY_REPORT.md`, `FULL_SOFTWARE_AUDIT_DOSSIER.md`, `audit-screenshots/`
- `e2e/` — Playwright full-stack SQAT scripts (`sqat.mjs`, `live-sqat.mjs`)
- `.github/workflows/` — `ci.yml` (Ruff, `mypy`, Alembic, Pytest, Next.js lint/typecheck/build, `gitleaks`), `daily-alerts.yml` (08:00 UTC cron)
- `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `render.yaml`

## Key Feature Locations
- **Stripe billing, plan enforcement & webhook idempotency:**
  - Checkout, Portal, Webhook (`Stripe-Signature` HMAC verification + `stripe_events` dedupe): `backend/app/routers/billing.py`
  - Free-plan 5-item cap (`HTTP 402`): `backend/app/deps.py` (`enforce_plan_item_limit`)
  - Frontend billing & export UI: `frontend/src/app/app/billing/page.tsx`
- **Receipt uploads, durable storage & Claim Packet PDFs:**
  - Upload/download/delete/PDF endpoints & per-user rate limits: `backend/app/routers/warranties.py`
  - Magic-byte & Pillow pixel/dimension cap validation (`25 MP`, `8192 px`): `backend/app/security.py` (`validate_receipt_bytes`)
  - Durable storage router (`s3` | `db` | `local`): `backend/app/storage.py`
  - PDF generator: `backend/app/pdf_generator.py`
  - ZIP/JSON/CSV archive exporter: `backend/app/routers/export.py`
- **Automated renewal alerts:**
  - Cron endpoint (`X-Cron-Secret`, idempotent `alert_logs`): `backend/app/routers/alerts.py`
  - GitHub Actions daily trigger: `.github/workflows/daily-alerts.yml`
- **Session security & CSRF defense:**
  - Rotating HttpOnly refresh cookies, reuse-detection family revocation, production Origin/Referer check: `backend/app/routers/auth.py`

## Code Conventions
- **Visual design system:** Swiss-fintech light-mode neutral palette (`#F8FAFC`, `#FFFFFF`, `1px solid #E2E8F0`, brand `#0F4C5C`, semantic status badges meeting WCAG 2.2 AA `>= 4.5:1` contrast). Use `tabular-mono` (`JetBrains Mono`, `tabular-nums`) for currency, dates, serial numbers, and countdowns.
- **API safety:** Every request Pydantic schema sets `ConfigDict(extra="forbid")`. Every JSON endpoint declares an explicit `response_model`. Never return raw `dict` payloads or trust client-supplied filenames/MIME types.
- **Storage safety:** Never write uploaded files to container local disk in `ENV=production` (`config.py` and `storage.py` both block it).
- **Environment variables:** Single root `.env.example` only. Never commit `.env` or secret values.

## Verification & Test Commands
```bash
# Backend lint, typecheck, and full async pytest suite (uses pgserver if DATABASE_URL unset)
cd backend
.venv/bin/ruff check app tests
.venv/bin/mypy app
.venv/bin/pytest -v

# Backend static security scan
.venv/bin/bandit -r app -q

# Frontend typecheck, lint, and production build
cd frontend
npm run typecheck
npm run lint
npm run build

# End-to-end Playwright SQAT against local stack or live deployment
cd e2e
node sqat.mjs
node live-sqat.mjs
```
