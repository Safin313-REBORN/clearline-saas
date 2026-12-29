# Changelog

All notable changes follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-12-29

### Added
- Next.js 15 App Router web app (`Next.js Web/` / `frontend/`) + FastAPI / async SQLAlchemy 2.0 / PostgreSQL 16 API (`FastAPI API/` / `backend/`).
- Marketing site, interactive obligation ledger preview, leakage calculator, pricing matrix, and standalone `/privacy`, `/terms`, `/security`, `/login`, and `/register` routes.
- Authenticated vault (`/app`) with tabular KPIs, deadline timeline (Cancel / Claim PDF / Review actions), 6-month Recharts cashflow projection, `Cmd+K` palette, and CRUD drawers.
- 5 core workflows: renewal tracking, free-trial cutoff alerts, magic-byte + Pillow-validated receipt uploads, 1-click ReportLab Claim PDF export, and scheduled daily alert cron (`.github/workflows/daily-alerts.yml`).
- Pluggable durable receipt storage (`app/storage.py`: S3/R2 or PostgreSQL `receipt_blobs`; local disk forbidden in production) + streaming ZIP/JSON/CSV archive export.
- Stripe Checkout, Customer Portal, HMAC-verified idempotent webhooks, and server-side Free Starter 5-item cap (`HTTP 402`).
- Standalone `database/schema.sql`, dev-only `database/seed.sql`, `docker-compose.yml`, Next.js `output: "standalone"` Dockerfile, hash-locked `requirements.lock`, `HowToSetup.md`, `CLAUDE.md`, `LICENSE-NOTE.md`, `docs/api-reference.md`, and Vitest unit/component tests.

### Security
- Argon2id auth, HS256 JWT + rotating `HttpOnly`/`Secure` refresh cookies with replay family revocation, and fail-fast production validator blocking weak/placeholder `JWT_SECRET`/`CRON_SECRET`.
- Strict production CSRF check (`app/sessions.py`): `/auth/refresh` and `/auth/logout` reject missing, malformed, or untrusted `Origin`/`Referer` headers with `HTTP 403`.
- Owner-only household RBAC with SHA-256 hashed 7-day invites, `extra="forbid"` DTOs, explicit `response_model` schemas, security headers, and per-user sliding-window rate limits (optional Redis).
- Hash-pinned Python dependencies (`requirements.lock`), exact-pinned `lucide-react`, CI `pip-audit` + `npm audit --omit=dev` + `bandit` + `mypy` + `ruff` + `gitleaks` + `vitest`.
- Fail-fast Docker Compose secrets (`:?`), Postgres bound to `127.0.0.1:5432`, and plaintext demo passwords removed from `seed.sql` and `README.md`.

### Fixed
- Eliminated duplicate unique index on `refresh_tokens.token_hash` (migration `0002_receipts_and_index_cleanup`).
- Achieved 0 WCAG 2.2 AA violations (`@axe-core/playwright`) and Lighthouse `/` scores of Perf `91`, A11y `100`, BP `100`, SEO `100`.
- Extracted `app/sessions.py`, `app/services/account.py`, `make_token` pytest fixture, `src/lib/constants.ts`, and `src/hooks/useRecordList.ts`.
