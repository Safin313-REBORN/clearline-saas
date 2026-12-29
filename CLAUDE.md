# CLAUDE.md — Clearline Architecture Map

| Path Mapping | Backend | Frontend |
| --- | --- | --- |
| **GitHub repo** | `backend/` | `frontend/` |
| **Submission ZIP** | `FastAPI API/` | `Next.js Web/` |

## Layout
- `Next.js Web/` (`frontend/`) — Next.js `15.5.31` (`output: "standalone"`), Node `>=22`, TypeScript, Tailwind v3.4, Zod v4, TanStack Query, Recharts, Vitest
  - `src/app/` — `/`, `/login`, `/sign-in`, `/register`, `/privacy`, `/terms`, `/security`, `/opengraph-image`, `/app/{subscriptions,warranties,documents,alerts,household,billing}`
  - `src/components/` — `brand/ClearlineLogo.tsx`, `auth/AuthScreen.tsx`, `app/{AppShell,CashflowChart,CommandPalette,RecordDrawer}.tsx`
  - `src/hooks/useRecordList.ts` — Shared search, filter, pagination & reset hook for ledger pages
  - `src/lib/` — `api.ts` (silent 401 refresh), `auth.tsx` (`applySession()`), `constants.ts` (`PASSWORD_MIN`/`MAX`, `FREE_PLAN_ITEM_LIMIT`, `SESSION_HINT_KEY`), `schemas.ts`, `date.ts`
  - `src/__tests__/` — `urgency.test.tsx`, `billing-gate.test.tsx`
- `FastAPI API/` (`backend/`) — FastAPI, Python `3.12`, async SQLAlchemy 2.0, `asyncpg`, Alembic, Pydantic v2
  - `app/config.py` — Settings (empty defaults for `JWT_SECRET`/`CRON_SECRET`, fail-fast prod validator), shared limits
  - `app/sessions.py` — Strict CSRF `Origin`/`Referer` check (403 if missing/untrusted in prod), cookie & JWT helpers
  - `app/services/account.py` — `get_user_by_email`, `create_user_account` (`IntegrityError` → 409), atomic `delete_user_account`
  - `app/security.py` — `normalize_email`, Argon2id, JWT, pure-Python (`struct`/`zlib`) PNG/JPEG/PDF validation (`25 MP`, `8192 px`, CRC32, SOF0–SOF3, `%%EOF`), `check_auth_rate_limits()`
  - `app/pdf_generator.py` — Zero-dependency pure-Python PDF 1.4 Claim Packet generator (native JPEG `/DCTDecode`, SHA-256 receipt verification)
  - `app/storage.py` — Durable receipt storage (`s3` | `db` `receipt_blobs` | dev-only `local`)
  - `app/deps.py` — `get_current_user`, `get_scoped_record` (strict `404`), `enforce_plan_item_limit` (`402`)
  - `app/routers/` — `health`, `auth`, `dashboard`, `subscriptions`, `warranties`, `documents`, `household` (owner-only + single-use email-bound invites), `export`, `billing` (`stripe.Webhook.construct_event`), `alerts` (batched JOINs, cron hidden from OpenAPI via `include_in_schema=False`)
  - `requirements.in` → single SHA-256 hash-pinned `requirements.txt` (zero Pillow/ReportLab); `requirements-dev.in` → hash-pinned `requirements-dev.txt`
- `database/` — `schema.sql` (manual/VPS), `seed.sql` (dev-only) · `docs/` — `api-reference.md`, `audit-screenshots/` · `docker-compose.yml` · `render.yaml` · `.github/workflows/{ci,daily-alerts}.yml`

## Supply-Chain Note (`frontend/package.json`)
`overrides.postcss = "8.5.35"` is retained because `next@15.5.31` (latest `15.5.x`) pins `postcss <=8.5.22`, triggering `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, and `GHSA-r28c-9q8g-f849` (fix requires breaking Next.js 16 upgrade); with it active, `npm audit --omit=dev` reports **0 vulnerabilities**.

## Key Verification Commands
```bash
# Backend (zero ignores)
cd backend && pip install --require-hashes -r requirements.txt && pip install --require-hashes -r requirements-dev.txt
pip-audit -r requirements.txt && ruff check app tests && ruff format --check app tests && mypy app && bandit -r app -q && pytest -v

# Frontend
cd frontend && npm ci && npm audit --omit=dev && npm run lint && npm run typecheck && npm test && npm run build
```
