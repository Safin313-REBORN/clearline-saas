# CLAUDE.md — Clearline Architecture Map

| Path Mapping | Backend | Frontend |
| --- | --- | --- |
| **GitHub repo** | `backend/` | `frontend/` |
| **Submission ZIP** | `FastAPI API/` | `Next.js Web/` |

## Layout
- `frontend/` (`Next.js Web/`) — Next.js `15.5.31` (`output: "standalone"`), Node `>=22`, TS, Tailwind v3.4, Zod v4, TanStack Query, Recharts, Vitest, ESLint CLI (`eslint .`)
  - `src/app/` — `/`, `/login`, `/sign-in`, `/register`, `/privacy`, `/terms`, `/security`, `/opengraph-image`, `/app/{subscriptions,warranties,documents,alerts,household,billing}`
  - `src/components/` — `brand/ClearlineLogo.tsx`, `auth/AuthScreen.tsx`, `app/{AppShell,CashflowChart,CommandPalette,RecordDrawer}.tsx`
  - `src/hooks/useRecordList.ts` — Shared search, filter, pagination & reset hook for ledger pages
  - `src/lib/` — `api.ts` (silent 401 refresh), `auth.tsx` (`syncSessionUser`, `applySession`, `postAuth`), `constants.ts` (`PASSWORD_MIN`/`MAX`, `FREE_PLAN_ITEM_LIMIT`, `SESSION_HINT_KEY`), `schemas.ts`, `date.ts`
  - `src/__tests__/` — `urgency.test.tsx`, `billing-gate.test.tsx`
- `backend/` (`FastAPI API/`) — FastAPI, Python `3.12`, async SQLAlchemy 2.0, `asyncpg`, Alembic (`0001`–`0003`), Pydantic v2
  - `app/config.py` — Settings (`MIN_SECRET_LENGTH`, `DISALLOWED_SECRET_PLACEHOLDERS`, empty secret defaults, fail-fast prod validator)
  - `app/sessions.py` — Strict CSRF `Origin`/`Referer` check (403 in prod), cookie helpers, `rotate_refresh_session`, `revoke_refresh_token`
  - `app/services/account.py` — `get_user_by_email`, `create_user_account` (`IntegrityError` → 409), atomic `delete_user_account`
  - `app/security.py` — `AuthRateLimitScope`, `normalize_email`, Argon2id, JWT, pure-Python PNG/JPEG/PDF validator (`25 MP`, `8192 px`, CRC32, SOF0–SOF3, `%%EOF`)
  - `app/pdf_generator.py` — Zero-dependency pure-Python PDF 1.4 Claim Packet generator (JPEG `/DCTDecode`, SHA-256 verification)
  - `app/storage.py` — Durable receipt storage (`s3` | `db` `receipt_blobs` | dev-only `local`)
  - `requirements.in` / `requirements-dev.in` → SHA-256 hash-pinned `requirements.txt` & `requirements-dev.txt` (zero Pillow/ReportLab)
- `database/` — `schema.sql` (bare-SQL alternative to Alembic, parity-tested), `seed.sql` (dev-only)
- `docs/` — `api-reference.md`, `erd.md`, `deployment.md`, `audit-screenshots/` · `docker-compose.yml` · `render.yaml` · `.github/workflows/{ci,daily-alerts}.yml`

## Security & Schema Verification Summary
| Control | Authoritative File | Guarantee |
| --- | --- | --- |
| FK indexes & cascades | `app/models.py`, `alembic/versions/0003_*.py` | All FKs indexed w/ explicit `ON DELETE`; `next_billing_date`, `trial_end_date`, `warranty_expiry_date`, `expiry_date` indexed |
| Schema parity | `tests/test_schema_parity.py` | Asserts identical tables, columns, constraints, and indexes between `database/schema.sql` and `alembic upgrade head` |
| Tenant isolation | `app/deps.py` (`get_scoped_record`, `get_refresh_cookie`) | Scoped `owner_id`/household lookup returning strict `404` on cross-tenant access |
| Household RBAC | `app/routers/household.py` | Owner-only invite/remove (`403` for non-owners), single-use email-bound SHA-256 7d invite tokens |
| Billing fail-closed | `app/routers/billing.py` | `stripe.Webhook.construct_event` returns `400` if secret or signature is missing/invalid (even in sandbox) |
| Internal alerts | `app/routers/alerts.py` | `secrets.compare_digest` on `X-Cron-Secret`, batched SQL JOINs, `include_in_schema=False` |
| Atomic deletion | `app/services/account.py` | Deletes user + all dependent rows via `ON DELETE CASCADE` (0 orphans), then removes external receipts |

## Supply-Chain Note (`frontend/package.json`)
`overrides.postcss = "8.5.35"` is retained because `next@15.5.31` (latest `15.5.x`) pins `postcss <=8.5.22` (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`; fix requires Next.js 16 upgrade). With the override, `npm audit --omit=dev` reports **0 vulnerabilities** and `npm ls postcss` shows a single deduped version.

## Verification Commands
```bash
cd backend && pip install --require-hashes -r requirements.txt && pip install --require-hashes -r requirements-dev.txt
pip-audit -r requirements.txt && pip-audit -r requirements-dev.txt && ruff check app tests && ruff format --check app tests && mypy app && bandit -r app -q && pytest -v
cd frontend && npm ci && npm audit --omit=dev && npm run lint && npm run typecheck && npm test && npm run build
```
