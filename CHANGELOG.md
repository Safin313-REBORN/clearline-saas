# Changelog

All notable changes follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.2] - 2026-12-29

### Security
- Enforced strict tenant-scoped `404` lookup (`get_scoped_record`) across all by-id `GET`/`PATCH`/`DELETE`/`receipt`/`claim-pdf` routes in `subscriptions.py`, `warranties.py`, and `documents.py` (prevents cross-user UUID enumeration).
- Added `POST /api/v1/household/invites/accept` with single-use, expiring, email-bound SHA-256 hashed invite tokens, plus strict owner-only household RBAC checks.
- Upgraded `billing.py` webhook verification to `stripe.Webhook.construct_event` returning `HTTP 400` when `STRIPE_WEBHOOK_SECRET` is unset or signature fails.
- Switched `alerts.py` cron auth directly to `secrets.compare_digest` (rejecting empty secret) and replaced full-table `User` load + N+1 lookups with SQL `JOIN`s and batched `AlertLog` idempotency lookup.
- Hardened `services/account.py` (`delete_user_account`) to commit user/cascade deletion in a single atomic DB transaction before removing external S3/local receipt objects.

### Changed
- Verified every PyPI version in `/tmp/cl-verify` and every npm package version on registry; added `"engines": { "node": ">=22" }` and exact pins across `frontend/package.json`.
- Extracted `check_auth_rate_limits()` in `app/security.py`, extended `useRecordList.ts` with pagination/reset helpers, and added `backend/tests/test_config_parity.py` verifying frontend/backend constant parity (`PASSWORD_MIN`, `PASSWORD_MAX`, `FREE_PLAN_ITEM_LIMIT`).
- Added CI `requirements.txt` ↔ `requirements.lock` drift check, ephemeral CI-only env var labeling, and documented `CVE-2026-137940` (`pillow==13.0.0`, no upstream fix on PyPI yet).

## [1.0.1] - 2026-12-29

### Added
- Standalone Next.js `output: "standalone"` Dockerfile, fail-fast `docker-compose.yml` (`:?` secrets, `127.0.0.1:5432`, Alembic-only schema authority), hash-locked `requirements.lock`, and Vitest frontend tests (`urgency.test.tsx`, `billing-gate.test.tsx`).

### Security
- Added fail-fast production validator in `app/config.py` rejecting weak/placeholder `JWT_SECRET`/`CRON_SECRET`, strict CSRF `Origin`/`Referer` check in `app/sessions.py` (403 on missing/untrusted), and removed plaintext demo passwords from `seed.sql` and `README.md`.

## [1.0.0] - 2026-12-29

### Added
- Initial Clearline release: Next.js 15 App Router frontend + FastAPI / async SQLAlchemy 2.0 / PostgreSQL 16 backend, interactive obligation ledger, leakage calculator, durable receipt storage (`receipt_blobs` / S3), ReportLab Claim PDF export, ZIP archive export, daily alert cron, standalone legal/SEO routes, `database/schema.sql`, and CI pipeline (`gitleaks`, Ruff, `mypy`, Bandit, Pytest, ESLint, `tsc`, `next build`).
