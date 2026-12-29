# Changelog

All notable changes to Clearline will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-29

### Added
- **Full-stack monorepo architecture** combining a Next.js 15 App Router frontend (`frontend/`) and a FastAPI + async SQLAlchemy 2.0 + PostgreSQL 16 backend (`backend/`).
- **Swiss-fintech marketing & conversion site** with interactive live obligation ledger preview, annual leakage & break-even calculator, 3-band core architecture showcase, transparent security specification, 3-tier pricing matrix with monthly/annual toggle, and standalone `/privacy`, `/terms`, `/security`, `/login`, and `/register` routes.
- **Authenticated obligation vault (`/app`)** featuring 4 tabular-numeric KPI tiles, chronological deadline timeline with inline cancel/Claim PDF/review actions, Recharts 6-month cashflow projection, `Cmd+K` search, and full CRUD slide-over drawers for subscriptions, warranties (with receipt upload), and critical documents.
- **5 core differentiating workflows:** recurring renewal tracking, free-trial cutoff alerts, validated receipt uploads, 1-click ReportLab Warranty Claim PDF generation, and scheduled daily alert dispatch via `POST /api/v1/internal/run-alerts` (`.github/workflows/daily-alerts.yml`).
- **Durable pluggable receipt storage** (`backend/app/storage.py`) supporting S3/Cloudflare R2 (`boto3`) and PostgreSQL `receipt_blobs` (`alembic` revision `0002_receipts_and_index_cleanup`), forbidding ephemeral local disk writes in production.
- **Full data portability & billing** with streaming ZIP archive export (`vault.json`, CSV tables, stored receipts), Stripe Checkout/Portal sessions, HMAC-verified idempotent webhooks, and server-side Free Starter 5-item cap enforcement (`HTTP 402`).
- **Turnkey packaging & documentation:** consolidated root `.env.example`, standalone `database/schema.sql` & `database/seed.sql`, `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `HowToSetup.md`, `CLAUDE.md`, `LICENSE-NOTE.md`, and `docs/api-reference.md`.

### Security
- Argon2id password hashing (`t=3, m=65536, p=4`), short-lived HS256 JWT access tokens, and rotating `HttpOnly`/`Secure` refresh cookies with reuse-detection session-family revocation.
- Production `Origin`/`Referer` CSRF validation on `/api/v1/auth/refresh` and `/api/v1/auth/logout` (`HTTP 403` on mismatch).
- Strict `extra="forbid"` Pydantic request schemas preventing mass assignment, strict CORS allowlist, security headers (`HSTS`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`), and RBAC isolation across all CRUD and export routes.
- Magic-byte upload validation hardened with Pillow integrity decoding (`MAX_IMAGE_PIXELS = 25_000_000`, `8192 px` max side) and `10 MB` upload cap (`HTTP 413`).
- Per-user sliding-window rate limits (optional Redis backend with in-memory fallback) on auth, uploads, Claim PDF (`15/min`), ZIP export (`5/min`), and household invites (`10/hr`).
- Dependency & CI hardening: Next.js `15.5.31`, Zod `4.6.7`, `postcss` `8.5.35`, `npm audit --omit=dev` (0 vulnerabilities), Bandit (0 issues), Ruff, `mypy`, and `gitleaks` secret scanning in GitHub Actions.

### Fixed
- Eliminated duplicate unique index on `refresh_tokens.token_hash` via Alembic migration `0002_receipts_and_index_cleanup`.
- Achieved **0 WCAG 2.2 AA violations** across `/`, `/privacy`, `/terms`, `/security`, and `/register` (`@axe-core/playwright`) and Lighthouse Accessibility/Best Practices/SEO scores of `100` on `/`.
- Added canonical `<link>`, dynamic `1200×630` `opengraph-image.tsx`, accurate `robots.txt` / `sitemap.xml`, instant Recharts rendering (`isAnimationActive={false}`), stacked mobile layouts at `390px`, pluralization fixes, and inline document review links.
