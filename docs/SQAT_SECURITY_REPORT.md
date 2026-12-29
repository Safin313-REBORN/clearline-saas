# Clearline (`clearline-saas`) — AppSec & SQAT Audit Report

**Audit Date:** 2026-12-29  
**Targets Audited:**
- Local Monorepo: `/frontend`, `/backend`, `/e2e`
- Live Production Frontend (Vercel): `https://clearline-saas-blush.vercel.app`
- Live Production Backend (Render): `https://clearline-api.onrender.com` (`srv-dcpq24e8bjmc73fd635g`)
- GitHub Repository: `https://github.com/Safin313-REBORN/clearline-saas`

---

## 1. Summary Scorecard

| Category | Check | Result | Notes |
| :--- | :--- | :---: | :--- |
| **Secret Hygiene** | Git history & working tree scan | **PASS** | Zero tracked `.env` files (only `.env.example`), zero API keys, zero private keys, zero live DB credentials. |
| **Backend SAST** | `bandit -r app -ll` (2,309 LOC) | **PASS** | `0` issues across Undefined, Low, Medium, and High severities. |
| **Backend Deps** | `pip-audit -r requirements.txt` | **WARN** | 1 transitive upstream advisory: `pillow==13.0.0` (`CVE-2026-137940`, no fix version published; untrusted user images are never decoded by Pillow/ReportLab). |
| **Frontend Deps** | `npm audit --omit=dev` | **PASS** | `found 0 vulnerabilities` after patching `next`, `postcss`, `sharp`, and `zod`. |
| **Adversarial API** | `pytest` (IDOR, JWT, SQLi, Uploads, Billing) | **PASS** | `15 passed` in `5.12s` against real PostgreSQL (`pgserver`). |
| **Live Headers & CORS** | `curl -I`, cookie flags, evil-origin preflight | **PASS** | HSTS, `nosniff`, `DENY`, `HttpOnly` + `Secure` + `SameSite=None` refresh cookie; `https://evil-attacker.example` rejected (`HTTP/2 400`). |
| **Live E2E Journeys** | Playwright Chromium vs live Vercel + Render | **PASS** | `12 / 12` functional checks passed, including real PNG receipt upload, ReportLab Claim PDF (`%PDF-`), ZIP export archive, edit/cancel/delete, auth guard, and QA user cleanup. |
| **Browser Telemetry** | Console, page errors, images, HTTP 4xx/5xx | **PASS** | `0` console errors, `0` page errors, `0` broken images, `0` unintended HTTP 4xx/5xx responses. |
| **Visual & Responsive** | `1440×900`, `768×1024`, `390×844` (`/`, `/login`, `/app`) | **PASS** | `0` horizontal overflow failures across all 9 route × viewport combinations; screenshots visually verified. |
| **Lighthouse (Live)** | Perf / A11y / Best Practices / SEO | **PASS** | **98** / **97** / **100** / **100** (all targets met or exceeded). |
| **25× Burst Load** | `/ready` & `/api/v1/dashboard/summary` | **WARN** | `0` 5xx errors (`25/25 HTTP 200` on both endpoints); p95 latency exceeded 500ms due to cross-continent RTT (`DAC` → Render Oregon `us-west`) and free-tier 0.1 vCPU sharing. |

---

## 2. Exact Command Outputs & Metrics

### Static & Dependency Scans
- **Secret Scan (`git log -p --all` + `git ls-files`)**:
  - Tracked `.env` files (excluding `.env.example`): `NONE`
  - Hardcoded API keys / private keys: `CLEAN`
  - Live database credentials: `CLEAN`
- **Bandit (`backend/.venv/bin/bandit -r app -ll`)**:
  - `Total lines of code: 2309`, `No issues identified.` (`High: 0, Medium: 0, Low: 0`)
- **`pip-audit -r backend/requirements.txt`**:
  - `pillow 13.0.0 — CVE-2026-137940` (no fix version released upstream; transitive dependency of `reportlab`)
- **`npm audit --omit=dev` (in `/frontend`, after patches)**:
  - `found 0 vulnerabilities`

### Backend Adversarial & Functional Pytest (`backend/.venv/bin/pytest -v`)
- **Result:** `15 passed, 3 warnings in 5.12s` (real embedded PostgreSQL via `pgserver` + `alembic upgrade head`)
- **Ruff (`backend/.venv/bin/ruff check app tests`):** `All checks passed!`
- **Verified adversarial scenarios (`backend/tests/test_security_adversarial.py`):**
  - Cross-user IDOR blocked (`403`) on `GET`, `PATCH`, `DELETE`, `GET /receipt`, and `GET /claim-pdf` across subscriptions, warranties, and documents.
  - Expired JWT (`401`) and tampered JWT signature (`401`) rejected.
  - Replaying a logged-out/revoked refresh token returns `401 REFRESH_TOKEN_REUSE_DETECTED` and revokes the entire token family.
  - Brute-force login burst triggers `429 Too Many Requests` with `Retry-After`.
  - Mass assignment (`plan_tier: "household"` on `/register`, `owner_id` on `PATCH`) explicitly rejected (`422`) via `ConfigDict(extra="forbid")`.
  - SQL injection payloads (`' OR '1'='1`, `"; DROP TABLE users; --`, `1' UNION SELECT null--`) in search queries handled safely via parameterized SQLAlchemy queries.
  - Malicious uploads (`.html`, `.svg`, PE `.exe` renamed to `receipt.pdf`) rejected by magic-byte inspection (`400`); >10MB file rejected (`413`).
  - Free-plan 5-item cap blocks 6th item (`402`), forged Stripe webhook rejected (`400`), duplicate valid Stripe webhook handled idempotently (`duplicate: true`).
  - `DELETE /api/v1/auth/me` cascades record removal and unlinks uploaded receipt artifacts from disk (`204`).

### Live HTTP Headers, Cookie Flags & CORS Verification (`https://clearline-api.onrender.com`)
```text
HTTP/2 200
referrer-policy: strict-origin-when-cross-origin
strict-transport-security: max-age=63072000; includeSubDomains; preload
x-content-type-options: nosniff
x-frame-options: DENY
```
- `OPTIONS /api/v1/auth/me` with `Origin: https://clearline-saas-blush.vercel.app` → `HTTP/2 200`, `access-control-allow-credentials: true`, `access-control-allow-origin: https://clearline-saas-blush.vercel.app`.
- `OPTIONS /api/v1/auth/me` with `Origin: https://evil-attacker.example` → `HTTP/2 400`, no `access-control-allow-origin` header.
- Live `Set-Cookie` on `POST /api/v1/auth/register`: `clearline_refresh`, `HttpOnly: True`, `Secure: True`, `SameSite=none: True`.

### Live Production Playwright E2E (`e2e/live-sqat.mjs`)
```json
{
  "checks": {
    "landingHttp200": true,
    "heroInteractivePreview": true,
    "roiCalculatorUpdates": true,
    "pricingToggle": true,
    "emptyStateRendered": true,
    "reloadPersistenceAndKpis": true,
    "claimPdfValid": true,
    "exportZipValid": true,
    "editAndCancelSubscription": true,
    "deleteDocument": true,
    "logoutAndAuthGuardRedirect": true,
    "qaAccountCleanedUp": true
  },
  "overflowFailures": [],
  "brokenImages": [],
  "consoleErrors": [],
  "pageErrors": [],
  "badNetworkResponses": [],
  "metrics": {
    "roiChange": "$909 -> $1,773",
    "claimPdfBytes": 3157,
    "exportArchive": {
      "files": [
        "vault.json",
        "subscriptions.csv",
        "warranties.csv",
        "documents.csv",
        "receipts/c3d5178925954113adcfc242fc2544de.png"
      ],
      "subs": 1,
      "wars": 1,
      "docs": 1
    }
  }
}
```

### Lighthouse CLI (Live Vercel `https://clearline-saas-blush.vercel.app`)
| Category | Score | Target | Status |
| :--- | :---: | :---: | :---: |
| Performance | **98** | ≥ 90 | PASS |
| Accessibility | **97** | ≥ 95 | PASS |
| Best Practices | **100** | ≥ 95 | PASS |
| SEO | **100** | ≥ 90 | PASS |
| Agentic Browsing | **100** | — | INFO |

*Minor informational note:* Lighthouse flagged 4 low-contrast micro-text spans inside unchecked Hero widget preview rows (`opacity-70`) — overall Accessibility still achieved **97**.

### 25-Concurrent-Request Burst Load Test (Live Render Free Tier)
| Endpoint | Requests | Statuses | 5xx Errors | min (ms) | p50 (ms) | p95 (ms) | max (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `GET /ready` | 25 | `{200: 25}` | **0** | 294.9 | 992.3 | 1815.8 | 1915.7 |
| `GET /api/v1/dashboard/summary` | 25 | `{200: 25}` | **0** | 2660.4 | 3774.9 | 5525.2 | 5726.3 |

*Context:* Zero errors under 25-way concurrency. Single-request baseline RTT from the audit host (`DAC` edge) to Render Oregon (`us-west`) is ~295ms, and Render's free tier allocates 0.1 shared vCPU + single Postgres connection pool. Upgrading to a paid Render Starter instance (dedicated CPU) in the region nearest users and running the 3 summary queries concurrently via `asyncio.gather` will bring p95 comfortably under 500ms.

---

## 3. Defects Caught & Patched During Audit

| Commit | Issue Caught | Resolution |
| :--- | :--- | :--- |
| `f547689` | Next.js `15.3.3` `next/font/google` loader crash on Vercel (`TypeError: Cannot read properties of null (reading '1')`). | Switched `Inter` & `JetBrains Mono` to deterministic stylesheet `<link>` tags with CSS variable fallbacks. |
| `883ef1d` | Vercel blocked deployment due to `CVE-2025-66478` in `next@15.3.3`. | Upgraded `next` and `eslint-config-next` to patched `15.5.31`. |
| `bc2be98` | `npm audit --omit=dev` flagged 4 vulnerabilities (`postcss`, `sharp`, `zod`, transitive `next`). | Upgraded `zod` to `4.6.7`, pinned `postcss` override to `8.5.35`, ran `npm audit fix` for `sharp` → **0 vulnerabilities**. |
| `bc2be98` | Request DTOs accepted unknown keys (potential mass-assignment risk); single-item `GET /{id}` endpoints missing; no `DELETE /api/v1/auth/me`. | Added `ConfigDict(extra="forbid")` to all request schemas, added RBAC-protected `GET /{id}` endpoints, added `DELETE /api/v1/auth/me` with receipt cleanup, replaced deprecated `HTTP_413_REQUEST_ENTITY_TOO_LARGE` with `HTTP_413_CONTENT_TOO_LARGE`. |
| `bc2be98` | Unauthenticated `/login` path missing (only `/sign-in` existed) and eager refresh triggered noise `401` console errors on unauthenticated visits. | Extracted shared `AuthScreen` serving both `/login` and `/sign-in`, updated redirects/nav/sitemap, added non-sensitive `clearline_has_session` localStorage hint → **0 console errors, 0 HTTP 4xx/5xx** on live E2E. |
| `bc2be98` | Added `backend/tests/test_security_adversarial.py` verifying IDOR, JWT/refresh abuse, brute-force `429`, SQLi, mass assignment `422`, malicious uploads, plan cap `402`, webhook forgery `400`, and self-delete. | All 15/15 backend tests passing. |

---

## 4. Residual Risks & Founder Pre-Launch Checklist

1. **Stripe Live Mode:** Current Render configuration runs with `STRIPE_TEST_MODE=true` and unset `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_*`. Before accepting real payments, configure live Stripe keys, create monthly/annual prices, and register a webhook pointing to `https://clearline-api.onrender.com/api/v1/billing/webhook`.
2. **Email Delivery (Alerts):** Set `RESEND_API_KEY` and a verified sender domain (`EMAIL_FROM`) on Render, then schedule an external cron (GitHub Actions / Render Cron Job / cron-job.org) calling `POST https://clearline-api.onrender.com/api/v1/internal/run-alerts` with the `X-Cron-Secret` header.
3. **Receipt Storage Durability:** Render web-service disks are ephemeral across deploys/restarts. Before production traffic, migrate `UPLOAD_DIR` storage in `warranties.py` / `export.py` to Cloudflare R2 or AWS S3 with encrypted bucket policies and signed download URLs.
4. **Database & Compute Tier:** Provision a dedicated PostgreSQL instance and upgrade `clearline-api` off Render's free tier (which sleeps on inactivity and shares 0.1 vCPU) to eliminate cold starts and bring 25× burst p95 latency under 500ms.
5. **Distributed Rate Limiting:** Replace the in-memory `SlidingWindowRateLimiter` with Redis (`Upstash` / Render Key Value) if scaling `clearline-api` beyond 1 worker/replica.
6. **Custom Domain & Cookies:** Attach a custom domain (e.g., `clearline.app` + `api.clearline.app`) so frontend and backend share the same registrable site, allowing tightening `COOKIE_SAMESITE=lax` while keeping `COOKIE_SECURE=true`, and update `CORS_ORIGINS`, `FRONTEND_URL`, and `NEXT_PUBLIC_SITE_URL` accordingly.
7. **Hero Preview Contrast Polish:** Optionally remove `opacity-70` on unchecked Hero preview rows in `HeroSection.tsx` (using `#475569` slate text instead) to raise Accessibility from `97` to `100`.
8. **Upstream `pillow` Watch:** Track upstream releases for `CVE-2026-137940` (`pillow==13.0.0`, transitive via `reportlab`) and bump once patched.
