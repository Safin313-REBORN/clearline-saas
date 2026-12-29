# Changelog

All notable changes follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.5] - 2026-12-30

### Added
- Indexed `subscriptions.trial_end_date` via Alembic migration `0003_index_trial_end_date` and mirrored in `database/schema.sql`.
- Added automated PostgreSQL schema-parity test (`backend/tests/test_schema_parity.py`) verifying `database/schema.sql` matches `alembic upgrade head` across all tables, columns, constraints, and indexes.
- Added standalone `docs/erd.md` and `docs/deployment.md`, plus Security & Schema Verification Summary table in `CLAUDE.md`.
- Added adversarial tests for active non-owner household member invite rejection (`403`), fail-closed empty `STRIPE_WEBHOOK_SECRET` in sandbox mode (`400`), and zero-orphan cascade deletion across all 8 user-dependent tables.

### Changed
- Replaced `DATABASE_URL` password token in `.env.example` with `<POSTGRES_PASSWORD>`; generated `TEST_FIXTURE_PASSWORD` dynamically at runtime via `secrets.token_urlsafe(12)`.
- Removed `env_file:` from `docker-compose.yml` and passed all 14 `api` env vars explicitly via Compose interpolation.
- Switched frontend `lint` script from deprecated `next lint` to `eslint .` with flat-config build ignores.
- Added `pip-audit -r requirements-dev.txt` (zero ignores) to CI alongside `requirements.txt`.
- Refactored `frontend/src/lib/auth.tsx` (`syncSessionUser`), `frontend/src/components/auth/AuthScreen.tsx` (single unified `handleSubmit`), `backend/app/deps.py` (`get_refresh_cookie`), and `backend/app/security.py` (`AuthRateLimitScope` `StrEnum`).
- Removed duplicated path-mapping table from `README.md`, clarified mutually exclusive `alembic upgrade head` vs `database/schema.sql` setup paths in `README.md` and `HowToSetup.md`.

## [1.0.4] - 2026-12-30

### Changed
- Hash-pinned backend dev dependencies (`backend/requirements-dev.in` → `backend/requirements-dev.txt`) and enforced `pip install --require-hashes -r requirements-dev.txt` plus `ruff format --check` in CI.
- Set `docker-compose.yml` `api` `env_file` to `{ path: .env, required: false }` while keeping fail-fast `:?` guards on `POSTGRES_PASSWORD`, `JWT_SECRET`, and `CRON_SECRET`.
- Replaced `change_me_db_password` in `.env.example` with `REPLACE_ME_openssl_rand_hex_24` and documented substitution on `DATABASE_URL`.
- Added a compact **Quickstart & Audit Summary** near the top of `README.md`; packaged ZIP docs (`README.md`, `CLAUDE.md`, `HowToSetup.md`) rewrite commands to `cd "FastAPI API"` and `cd "Next.js Web"`.
- Refactored `AuthScreen.tsx` (`mapZodIssues`, `runSubmit`), `auth.tsx` (`postAuth`), `sessions.py` (`rotate_refresh_session`, `revoke_refresh_token`), `config.py` (`MIN_SECRET_LENGTH`, `DISALLOWED_SECRET_PLACEHOLDERS`), `conftest.py` (`TEST_FIXTURE_PASSWORD`), and `test_config_parity.py` (works with both `frontend/` and `Next.js Web/`).
- Applied `ruff format` across `backend/app` and `backend/tests`.

## [1.0.3] - 2026-12-29

### Removed
- Removed `reportlab` and `pillow` completely — eliminates `CVE-2026-137940` and all `--ignore-vuln` flags (`pip-audit -r requirements.txt` passes with **0 vulnerabilities**).
- Consolidated to a single hash-pinned `backend/requirements.txt` (removed redundant secondary lockfile).

### Added
- Zero-dependency pure-Python PDF 1.4 Warranty Claim Packet generator (`backend/app/pdf_generator.py`) with Helvetica typography, structured metadata tables, SHA-256 receipt verification block, and native JPEG `/DCTDecode` XObject embedding.
- Pure-Python image/PDF validation (`struct` + `zlib`) in `backend/app/security.py`: PNG `IHDR`/`IEND` CRC32 & dimension checks, JPEG SOI/EOI & SOF0–SOF3 dimension checks, and PDF `%%EOF` trailer validation.
- Extracted `create_user_account()` and `get_user_by_email()` into `backend/app/services/account.py` with `IntegrityError` → HTTP 409 handling for concurrent duplicate signups, `normalize_email()` in `security.py`, and `SESSION_HINT_KEY` + `applySession()` in `frontend/src/lib/`.

### Security
- Generated ephemeral runtime `JWT_SECRET` / `CRON_SECRET` via `openssl rand -hex 32` in CI (zero hardcoded secret literals).
- Removed literal fallback defaults for `JWT_SECRET` and `CRON_SECRET` in `backend/app/config.py` (default `""`; fail-fast validation in production).
- Excluded `POST /api/v1/internal/run-alerts` from public OpenAPI schema (`include_in_schema=False`).
- Added `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` to root `.env.example`; switched `docker-compose.yml` `api` to `env_file: .env` and removed misleading runtime `NEXT_PUBLIC_*` env vars from `web`.

## [1.0.2] - 2026-12-29

### Security
- Enforced strict tenant-scoped `404` lookup (`get_scoped_record`) across all by-id routes in `subscriptions.py`, `warranties.py`, and `documents.py`.
- Added `POST /api/v1/household/invites/accept` with single-use, expiring, email-bound SHA-256 invite tokens and owner-only household RBAC.
- Upgraded `billing.py` webhook verification to `stripe.Webhook.construct_event` (`400` fail-closed); switched `alerts.py` cron auth to `secrets.compare_digest` with batched SQL JOIN queries.
- Hardened `delete_user_account()` for atomic cascade delete prior to external receipt removal; added `backend/tests/test_config_parity.py`.

## [1.0.1] - 2026-12-29

### Added
- Standalone Next.js `output: "standalone"` Dockerfile, fail-fast `docker-compose.yml`, and Vitest frontend tests (`urgency.test.tsx`, `billing-gate.test.tsx`).

### Security
- Added production weak/placeholder secret validator in `config.py`, strict CSRF `Origin`/`Referer` check in `sessions.py`, and removed plaintext demo passwords from `seed.sql` and `README.md`.

## [1.0.0] - 2026-12-29

### Added
- Initial Clearline release: Next.js 15 App Router frontend + FastAPI / async SQLAlchemy 2.0 / PostgreSQL 16 backend, interactive ledger, leakage calculator, durable receipt storage (`receipt_blobs` / S3), Claim PDF & ZIP exports, daily alert cron, legal/SEO routes, `database/schema.sql`, and CI pipeline.
