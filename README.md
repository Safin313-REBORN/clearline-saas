# Clearline — Personal & Household Obligation Ledger

Clearline is an institutional-grade B2C SaaS web app for protecting subscriptions, free-trial deadlines, product warranties/receipts, and critical document renewals—with **zero bank credentials**.

## Live Demo
- **Web App:** https://clearline-saas-blush.vercel.app
- **API Readiness:** https://clearline-api.onrender.com/ready
- **Demo Account:** `demo@clearline.example` *(Household tier; password supplied in the reviewer submission form — never stored in plaintext in the repo. Register at `/register` to test the Free 5-item cap.)*

## Target Users
- **Individuals & freelancers** stopping silent SaaS renewals and auto-converting free trials.
- **Households** sharing warranties, receipts, leases, insurance policies, and passport buffers.

## 5 Differentiating Features
1. **Renewal Tracking:** Monthly/quarterly/yearly subscription ledger, annualized KPIs, and 6-month cashflow projection.
2. **Trial Cutoff Alerts:** `trial_end_date` prioritization surfacing urgent cutoffs at the top of the dashboard timeline.
3. **Receipt Upload:** PNG/JPEG/PDF uploads validated by magic bytes and Pillow pixel/dimension caps (`25 MP`, `8192 px`, `10 MB` max) in durable `receipt_blobs` or S3/R2.
4. **Claim PDF Storage & Export:** 1-click ReportLab Warranty Claim Packet PDFs (`%PDF-`) plus full ZIP/JSON/CSV archive export.
5. **Automated Alert Scheduling:** Constant-time `X-Cron-Secret` endpoint (`POST /api/v1/internal/run-alerts`) driven daily by `.github/workflows/daily-alerts.yml` with Resend/sandbox logging and idempotency keys.

## Security Highlights
Argon2id auth · rotating `HttpOnly`/`Secure` refresh cookies with reuse revocation · strict production CSRF `Origin`/`Referer` enforcement (`403` if missing/untrusted) · fail-fast prod secret validator · owner-only household RBAC · `extra="forbid"` Pydantic DTOs · Stripe HMAC webhook verification · hash-locked `requirements.lock` · `gitleaks`, `pip-audit`, `bandit`, `npm audit`.

## Screenshots
![Clearline Desktop Landing](docs/audit-screenshots/desktop-home.png)
![Clearline Desktop Vault Dashboard](docs/audit-screenshots/desktop-app.png)

| Mobile Landing (`390px`) | Mobile Dashboard (`390px`) |
| --- | --- |
| ![Mobile Landing](docs/audit-screenshots/mobile-home.png) | ![Mobile Dashboard](docs/audit-screenshots/mobile-app.png) |

## Package Layout & Docs
- `Next.js Web/` (`frontend/` in git) · `FastAPI API/` (`backend/` in git) · `database/` (`schema.sql`, dev-only `seed.sql`) · `docs/api-reference.md` · `e2e/` · `.github/workflows/` · `docker-compose.yml` · `render.yaml`
- Setup guide: [HowToSetup.md](HowToSetup.md) · Architecture: [CLAUDE.md](CLAUDE.md) · API & ERD: [docs/api-reference.md](docs/api-reference.md) · Changelog: [CHANGELOG.md](CHANGELOG.md)

## Quick Start (Docker)
```bash
cp .env.example .env   # set POSTGRES_PASSWORD, JWT_SECRET, CRON_SECRET
docker compose up --build
```

## Licence
Single-product commercial buyer licence — see [LICENSE-NOTE.md](LICENSE-NOTE.md).
