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
  - `src/lib/` — `api.ts` (silent 401 refresh), `auth.tsx`, `constants.ts` (parity-tested against `backend/app/config.py`), `schemas.ts`, `date.ts`
  - `src/__tests__/` — `urgency.test.tsx`, `billing-gate.test.tsx`
- `FastAPI API/` (`backend/`) — FastAPI, Python `3.12`, async SQLAlchemy 2.0, `asyncpg`, Alembic, Pydantic v2
  - `app/config.py` — Settings, `PASSWORD_MIN`/`MAX`, `FREE_PLAN_ITEM_LIMIT`, fail-fast prod secret validator
  - `app/sessions.py` — Strict CSRF `Origin`/`Referer` check (403 if missing/untrusted in prod), cookie & JWT helpers
  - `app/services/account.py` — Atomic `delete_user_account(db, user)` (`ON DELETE CASCADE`, post-commit external receipt wipe)
  - `app/security.py` — Argon2id, JWT, Pillow-hardened validator (`25 MP`, `8192 px`, `img.verify()`), `check_auth_rate_limits()`
  - `app/storage.py` — Durable receipt storage (`s3` | `db` `receipt_blobs` | dev-only `local`)
  - `app/deps.py` — `get_current_user`, `get_scoped_record` (strict `404`), `enforce_plan_item_limit` (`402`)
  - `app/routers/` — `health`, `auth`, `dashboard`, `subscriptions`, `warranties`, `documents`, `household` (owner-only + single-use email-bound invites), `export`, `billing` (`stripe.Webhook.construct_event`), `alerts` (batched JOINs + `secrets.compare_digest`)
  - `requirements.in` → `requirements.txt` + SHA-256 `requirements.lock` (CI-enforced sync); `requirements-dev.txt`
- `database/` — `schema.sql` (manual/VPS), `seed.sql` (dev-only) · `docs/` — `api-reference.md`, `audit-screenshots/` · `e2e/` · `docker-compose.yml` · `render.yaml` · `.github/workflows/{ci,daily-alerts}.yml`

## Supply-Chain Note (`pip-audit`)
`CVE-2026-137940` affects `pillow==13.0.0` (latest published PyPI release, also transitive via `reportlab==5.2.0`) with no upstream fix available yet. Runtime decoding is mitigated in `app/security.py` via `Image.MAX_IMAGE_PIXELS = 25_000_000`, `MAX_IMAGE_DIMENSION = 8192`, format matching, and `Image.open().verify()`.

## Key Verification Commands
```bash
# Backend
cd backend && ruff check app tests && mypy app && bandit -r app -q && pytest -v
pip-audit -r requirements.lock --ignore-vuln CVE-2026-137940

# Frontend
cd frontend && npm ci && npm audit --omit=dev && npm run lint && npm run typecheck && npm test && npm run build
```

## Conventions
- All request DTOs use `ConfigDict(extra="forbid")`; all JSON routes declare `response_model`; all by-id reads/writes return `404` across tenants.
- Single root `.env.example` only; never commit `.env`, plaintext passwords, or allow ephemeral local receipt storage in prod.
