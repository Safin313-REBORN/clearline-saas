# Clearline — Personal & Household Obligation Ledger

Clearline is an institutional-grade B2C SaaS web app for protecting subscriptions, free-trial deadlines, product warranties/receipts, and critical document renewals—with **zero bank credentials**.

| Path Mapping | Backend | Frontend |
| --- | --- | --- |
| **GitHub repo** | `backend/` | `frontend/` |
| **Submission ZIP** | `FastAPI API/` | `Next.js Web/` |

## Live Demo
- **Web App:** https://clearline-saas-blush.vercel.app · **API:** https://clearline-api.onrender.com/ready
- **Demo Account:** `demo@clearline.example` *(Household tier; password provided in the reviewer submission form — never committed in plaintext. Register at `/register` to test the Free 5-item cap.)*

## 5 Differentiating Features
1. **Renewal Tracking:** Monthly/quarterly/yearly ledger, annualized KPIs, and 6-month Recharts cashflow projection.
2. **Trial Cutoff Alerts:** `trial_end_date` prioritization surfacing urgent cutoffs at the top of the timeline.
3. **Receipt Upload:** PNG/JPEG/PDF uploads validated by magic bytes + Pillow pixel/dimension caps (`25 MP`, `8192 px`, `10 MB`) in durable `receipt_blobs` or S3/R2.
4. **Claim PDF & Archive Export:** 1-click ReportLab Warranty Claim PDFs (`%PDF-`) plus streaming ZIP/JSON/CSV archive export.
5. **Automated Alert Scheduling:** `secrets.compare_digest` `X-Cron-Secret` endpoint (`POST /api/v1/internal/run-alerts`) driven daily by `.github/workflows/daily-alerts.yml` with batched JOIN queries and idempotency keys.

## Security & Quality Highlights
Argon2id auth · rotating `HttpOnly`/`Secure` refresh cookies w/ replay revocation · strict CSRF `Origin`/`Referer` enforcement (`403` if missing/untrusted) · fail-fast prod secret validator · scoped `404` anti-enumeration lookups · owner-only household RBAC w/ single-use email-bound invites · `stripe.Webhook.construct_event` (`400` fail-closed) · atomic `delete_user_account()` · hash-locked `requirements.lock` · CI (`.github/workflows/ci.yml`): lock sync check, `pip-audit`, Ruff, `mypy`, Bandit, Pytest, `npm audit`, ESLint, `tsc`, Vitest, `next build`, `gitleaks`.

## Screenshots
![Clearline Desktop Landing](docs/audit-screenshots/desktop-home.png)
![Clearline Desktop Vault Dashboard](docs/audit-screenshots/desktop-app.png)

| Mobile Landing (`390px`) | Mobile Dashboard (`390px`) |
| --- | --- |
| ![Mobile Landing](docs/audit-screenshots/mobile-home.png) | ![Mobile Dashboard](docs/audit-screenshots/mobile-app.png) |

## Docs & Deployment
- Setup (VPS & Docker): [HowToSetup.md](HowToSetup.md) · Architecture: [CLAUDE.md](CLAUDE.md) · API & ERD: [docs/api-reference.md](docs/api-reference.md) · Changelog: [CHANGELOG.md](CHANGELOG.md) · Render Blueprint: `render.yaml`

```bash
cp .env.example .env   # set POSTGRES_PASSWORD, JWT_SECRET, CRON_SECRET
docker compose up --build
```

## Licence
Single-product commercial buyer licence — see [LICENSE-NOTE.md](LICENSE-NOTE.md).
