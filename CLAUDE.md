# CLAUDE.md — Clearline Architecture Map

## Folder Layout
Git repo uses `frontend/` and `backend/`. The submission ZIP maps them to `Next.js Web/` and `FastAPI API/`.

- `Next.js Web/` (`frontend/`) — Next.js 15 (`output: "standalone"`), TypeScript, Tailwind v3.4, Zod v4, TanStack Query, Recharts, Vitest
  - `src/app/` — `/`, `/login`, `/sign-in`, `/register`, `/privacy`, `/terms`, `/security`, `/opengraph-image`, `/app/{subscriptions,warranties,documents,alerts,household,billing}`
  - `src/components/brand/ClearlineLogo.tsx` — SVG monogram logo
  - `src/components/auth/AuthScreen.tsx` — Sign in / Create account form
  - `src/components/app/` — `AppShell`, `CashflowChart`, `CommandPalette`, `RecordDrawer`
  - `src/hooks/useRecordList.ts` — Shared search/filter/pagination hook for Subscriptions, Warranties, Documents
  - `src/lib/` — `api.ts` (silent 401 refresh), `auth.tsx`, `constants.ts` (`PASSWORD_MIN`/`MAX`, `FREE_PLAN_ITEM_LIMIT`), `schemas.ts`, `date.ts`
  - `src/__tests__/` — Vitest tests (`urgency.test.tsx`, `billing-gate.test.tsx`)
- `FastAPI API/` (`backend/`) — FastAPI, Python 3.12, async SQLAlchemy 2.0, `asyncpg`, Alembic, Pydantic v2
  - `app/main.py` — App factory, CORS allowlist, `SecurityHeadersMiddleware`, routers
  - `app/config.py` — Settings + fail-fast prod validator for `JWT_SECRET`/`CRON_SECRET`
  - `app/sessions.py` — Strict CSRF `Origin`/`Referer` check (403 if missing/untrusted in prod), cookie helpers, session issuance
  - `app/services/account.py` — `delete_user_account(db, user)` receipt cleanup + cascade delete
  - `app/security.py` — Argon2id, JWT, Pillow-hardened magic-byte validator (`25 MP`, `8192 px`), `SlidingWindowRateLimiter`
  - `app/storage.py` — Durable receipt storage (`s3` via `boto3` | `db` via `receipt_blobs` | dev-only `local`)
  - `app/pdf_generator.py` — ReportLab Warranty Claim PDF builder
  - `app/models.py` — 10 tables; every FK indexed with explicit `ondelete`
  - `app/deps.py` — `get_current_user`, household RBAC, `enforce_plan_item_limit` (`HTTP 402`)
  - `app/routers/` — `health`, `auth`, `dashboard`, `subscriptions`, `warranties`, `documents`, `household`, `export`, `billing`, `alerts`
  - `requirements.in`, `requirements.txt`, `requirements.lock` (SHA-256 hashes), `requirements-dev.txt`
- `database/` — `schema.sql` (manual/VPS), `seed.sql` (dev-only demo data)
- `docs/` — `api-reference.md`, `audit-screenshots/`
- `e2e/` — Playwright SQAT scripts (`sqat.mjs`, `live-sqat.mjs`)
- `.github/workflows/` — `ci.yml` (Ruff, `mypy`, `bandit`, `pip-audit`, Alembic, Pytest, `npm audit`, ESLint, `tsc`, Vitest, `next build`, `gitleaks`), `daily-alerts.yml`
- `docker-compose.yml`, `render.yaml`

## Key Feature Files
- **Stripe billing & webhooks:** `app/routers/billing.py`, `app/deps.py`, `src/app/app/billing/page.tsx`
- **Receipt upload & Claim PDF:** `app/routers/warranties.py`, `app/storage.py`, `app/security.py`, `app/pdf_generator.py`, `app/routers/export.py`
- **Alert cron:** `app/routers/alerts.py`, `.github/workflows/daily-alerts.yml`

## Test & Verification Commands
```bash
# Backend
ruff check app tests && mypy app && bandit -r app -q && pytest -v
pip-audit -r requirements.txt --ignore-vuln CVE-2026-137940

# Frontend
npm audit --omit=dev && npm run lint && npm run typecheck && npm test && npm run build
```

## Conventions
- All request DTOs set `ConfigDict(extra="forbid")`; every JSON route declares `response_model`.
- Never allow ephemeral local receipt storage or weak secrets in `ENV=production`.
- Single root `.env.example` only; never commit `.env` or plaintext passwords.
