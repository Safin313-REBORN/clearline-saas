# Clearline — Personal & Household Obligation Ledger

Clearline is an institutional-grade B2C SaaS web application for protecting personal and household recurring subscriptions, free-trial deadlines, product warranties/receipts, and critical document renewals—built without bank-credential linking.

## Live Demo & Reviewer Access

| Resource | URL / Credentials |
| --- | --- |
| **Live Web App** | [https://clearline-saas-blush.vercel.app](https://clearline-saas-blush.vercel.app) |
| **Live API (`/ready`)** | [https://clearline-api.onrender.com/ready](https://clearline-api.onrender.com/ready) |
| **Demo Email** | `demo@clearline.example` |
| **Demo Password** | `ClearlineDemo2026!` |

> The pre-seeded demo account is on the **Household** plan so reviewers can test adding, editing, and exporting records without hitting the Free Starter 5-item cap. Register a new account at `/register` to verify the server-side 5-item Free plan limit.

## Target Users
- **Individuals & freelancers** eliminating forgotten SaaS renewals, post-promo price jumps, and auto-converting free trials.
- **Households & families** sharing one encrypted vault for appliances, electronics warranties, insurance policies, leases, and passport renewal buffers.
- **Privacy-conscious buyers** who want clear deadline enforcement and full data portability with **zero Plaid/bank logins**.

## Differentiating Features
1. **Renewal Tracking:** Unified subscription ledger (monthly, quarterly, yearly) with exact annualized run-rate KPIs, 6-month Recharts cashflow projections, and one-click cancellation state updates.
2. **Trial Cutoff Alerts:** Dedicated `trial` billing cycle tracking with `trial_end_date` prioritization that surfaces urgent cutoffs at the top of the Action Required timeline.
3. **Receipt Upload:** Drag-and-drop PNG/JPEG/PDF proof-of-purchase uploads validated by magic bytes and Pillow pixel/dimension caps (`25 MP`, `8192 px`, `10 MB` max), stored durably in PostgreSQL `receipt_blobs` or S3/Cloudflare R2.
4. **Claim PDF Storage & Compilation:** 1-click ReportLab Warranty Claim Packet PDF export combining serial numbers, purchase dates, merchant references, notes, and stored receipt metadata.
5. **Automated Alert Scheduling:** Idempotent cron endpoint (`POST /api/v1/internal/run-alerts`, protected by constant-time `X-Cron-Secret`) paired with `.github/workflows/daily-alerts.yml` (daily `08:00 UTC` schedule) and Resend email dispatch / sandbox logging.

## Additional Capabilities
- Household workspace governance with member invitations and role-based scoping.
- Complete self-service data portability (`GET /api/v1/export/archive` streaming `vault.json`, CSV tables, and stored receipts inside a ZIP).
- Stripe Checkout, Customer Portal, and HMAC-verified idempotent webhook handling (test/sandbox-ready).
- Full security hardening: Argon2id auth, rotating `HttpOnly`/`Secure` refresh cookies with reuse revocation, CSRF `Origin`/`Referer` enforcement, strict Pydantic `extra="forbid"` schemas, and sliding-window rate limits.
- Public SEO & legal routes (`/privacy`, `/terms`, `/security`, `/register`, `robots.txt`, `sitemap.xml`, `opengraph-image`).

## Screenshots

### Desktop Landing (`/`)
![Clearline Desktop Landing](docs/audit-screenshots/desktop-home.png)

### Desktop Vault Dashboard (`/app`)
![Clearline Desktop Dashboard](docs/audit-screenshots/desktop-app.png)

### Mobile Views (`390px`)
| Marketing Landing | Vault Dashboard |
| --- | --- |
| ![Clearline Mobile Landing](docs/audit-screenshots/mobile-home.png) | ![Clearline Mobile Dashboard](docs/audit-screenshots/mobile-app.png) |

## Repository Layout
- `frontend/` *(packaged as `Next.js Web/` in submission ZIP)* — Next.js 15 App Router, TypeScript, Tailwind CSS v3.4, Zod v4, TanStack Query, Recharts, Lucide
- `backend/` *(packaged as `FastAPI API/` in submission ZIP)* — FastAPI (Python 3.12), async SQLAlchemy 2.0, `asyncpg`, Alembic, Pydantic v2, Argon2id, PyJWT, ReportLab, Pillow, `boto3`, `redis`, Stripe SDK
- `database/` — Standalone PostgreSQL `schema.sql` and `seed.sql`
- `docs/` — [API Reference & ERD](docs/api-reference.md), [SQAT & Security Report](docs/SQAT_SECURITY_REPORT.md), [Full Audit Dossier](docs/FULL_SOFTWARE_AUDIT_DOSSIER.md)
- `e2e/` — Playwright full-stack SQAT scripts
- `docker-compose.yml` & `render.yaml` — Docker and Render Blueprint deployment configs
- `.github/workflows/` — Automated CI (`ci.yml`) and daily alert scheduler (`daily-alerts.yml`)

## Quick Start
See [HowToSetup.md](HowToSetup.md) for full Ubuntu VPS and Docker instructions, or launch immediately with Docker:
```bash
cp .env.example .env
docker compose up --build
```

## Verification & Quality
- **Backend:** `.venv/bin/ruff check app tests`, `.venv/bin/mypy app`, `.venv/bin/pytest -v` (16/16 passing on real PostgreSQL)
- **Frontend:** `npm run typecheck`, `npm run lint`, `npm run build`
- **CI:** Ruff, `mypy`, Alembic migrations, Pytest (Postgres 16), Next.js lint/typecheck/build, and `gitleaks` secret scan
- **Accessibility & Performance:** 0 WCAG 2.2 AA violations via `@axe-core/playwright`; Lighthouse `/` scores — Performance `91`, Accessibility `100`, Best Practices `100`, SEO `100`.

## Licence
Licensed as a single-product commercial software package. See [LICENSE-NOTE.md](LICENSE-NOTE.md) for full ownership, modification, and non-redistribution terms.
