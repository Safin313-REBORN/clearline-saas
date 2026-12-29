# Clearline (`clearline-saas`) — Full Forensic Software Audit Dossier

- **Audit Mode:** STRICT READ-ONLY INSPECTION (zero application code modified during this run)
- **Audit Date:** 2026-12-29T12:25Z
- **Repository:** `/home/safin313/.gemini/antigravity/scratch/clearline-saas`
- **External Audit Scripts Location:** `/home/safin313/.gemini/antigravity/brain/99b3cfa7-adc8-42c7-a867-e17d9fe7c9cc/scratch/forensic-audit/`
- **Saved Screenshots:** `docs/audit-screenshots/{desktop-home.png, mobile-home.png, desktop-app.png, mobile-app.png}`

---

## SECTION 1: LIVE DEPLOYMENT & ENVIRONMENT INVENTORY

### 1.1 Git Metadata
```text
HEAD: ef5f122
BRANCH: main
REMOTE: https://github.com/Safin313-REBORN/clearline-saas.git
STATUS:
 M backend/app/__init__.py
 M backend/app/routers/__init__.py
 (plus frontend/tsconfig.tsbuildinfo modified after tsc --noEmit)
```
`git diff --stat`:
```text
 backend/app/__init__.py         | 1 +
 backend/app/routers/__init__.py | 1 +
 frontend/tsconfig.tsbuildinfo   | 2 +-
 3 files changed, 3 insertions(+), 1 deletion(-)
```

### 1.2 Live URLs & GitHub Actions CI (`gh run list -L 3`)
- **Live Frontend URL (Vercel):** `https://clearline-saas-blush.vercel.app`
- **Live Backend URL (Render):** `https://clearline-api.onrender.com` (service ID `srv-dcpq24e8bjmc73fd635g`)
- **Latest CI Runs:**

| Run ID | Head SHA | Status | Conclusion | Created At | URL |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `52519442986` | `ef5f122` | `completed` | `success` | `2026-12-29T12:21:20Z` | https://github.com/Safin313-REBORN/clearline-saas/actions/runs/52519442986 |
| `52518783419` | `bc2be98` | `completed` | `success` | `2026-12-29T12:17:23Z` | https://github.com/Safin313-REBORN/clearline-saas/actions/runs/52518783419 |
| `52517578679` | `883ef1d` | `completed` | `success` | `2026-12-29T12:10:10Z` | https://github.com/Safin313-REBORN/clearline-saas/actions/runs/52517578679 |

### 1.3 Environment Variable Inventory (NAMES ONLY — Values Redacted)

**Frontend (Vercel — `vercel env ls`):**
| Name | Type | Environments | Status / Flag |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Config | `Production` | SET (not set for Preview/Development) |
| `NEXT_PUBLIC_SITE_URL` | — | — | **MISSING** (code falls back to `https://clearline-saas.vercel.app` instead of `https://clearline-saas-blush.vercel.app`) |

**Backend (Render API `/v1/services/srv-dcpq24e8bjmc73fd635g/env-vars`):**
| Name | Status | Flag / Note |
| :--- | :--- | :--- |
| `DATABASE_URL` | SET | Redacted |
| `JWT_SECRET` | SET | Redacted |
| `CRON_SECRET` | SET | Redacted |
| `CORS_ORIGINS` | SET | Redacted (locked to Vercel origin) |
| `FRONTEND_URL` | SET | Redacted (locked to Vercel origin) |
| `ENV` | SET | `value=production` |
| `COOKIE_SECURE` | SET | `value=true` |
| `COOKIE_SAMESITE` | SET | `value=none` |
| `PYTHON_VERSION` | SET | `value=3.12.7` |
| `STRIPE_TEST_MODE` | SET | **`value=true` (Test Mode active)** |
| `STRIPE_SECRET_KEY` | — | **MISSING** (Checkout/Portal return sandbox responses) |
| `STRIPE_WEBHOOK_SECRET` | — | **MISSING** (`/api/v1/billing/webhook` returns HTTP 503 if called) |
| `STRIPE_PRICE_PERSONAL_MONTHLY` | — | **MISSING** |
| `STRIPE_PRICE_PERSONAL_ANNUAL` | — | **MISSING** |
| `STRIPE_PRICE_HOUSEHOLD_MONTHLY` | — | **MISSING** |
| `STRIPE_PRICE_HOUSEHOLD_ANNUAL` | — | **MISSING** |
| `RESEND_API_KEY` | — | **MISSING** (alert emails log as `logged_sandbox`) |
| `EMAIL_FROM` | — | **MISSING** (defaults to `alerts@clearline.example`) |

### 1.4 Live Backend Health & Readiness (`curl -i`)

**`GET https://clearline-api.onrender.com/health`:**
```http
HTTP/2 200
date: Tue, 29 Dec 2026 12:23:10 GMT
content-type: application/json
referrer-policy: strict-origin-when-cross-origin
rndr-id: 73a28855-294f-4b09
server: cloudflare
strict-transport-security: max-age=63072000; includeSubDomains; preload
vary: Origin
vary: Accept-Encoding
x-content-type-options: nosniff
x-frame-options: DENY
x-render-origin-server: uvicorn
cf-cache-status: DYNAMIC
cf-ray: a718c63ef8be7ab7-DAC
alt-svc: h3=":443"; ma=86400

{"status":"ok","service":"clearline-api"}
TIMING_TOTAL_S: 0.394794
```

**`GET https://clearline-api.onrender.com/ready`:**
```http
HTTP/2 200
date: Tue, 29 Dec 2026 12:23:10 GMT
content-type: application/json
referrer-policy: strict-origin-when-cross-origin
rndr-id: 0a50ab9a-bb12-49b4
server: cloudflare
strict-transport-security: max-age=63072000; includeSubDomains; preload
vary: Origin
vary: Accept-Encoding
x-content-type-options: nosniff
x-frame-options: DENY
x-render-origin-server: uvicorn
cf-cache-status: DYNAMIC
cf-ray: a718c6410d40f417-DAC
alt-svc: h3=":443"; ma=86400

{"status":"ready","database":"connected","service":"clearline-api"}
TIMING_TOTAL_S: 0.399168
```

### 1.5 Live CORS Preflight (`Origin: https://evil-attacker.example`)
```http
HTTP/2 400
date: Tue, 29 Dec 2026 12:23:10 GMT
content-type: text/plain; charset=utf-8
access-control-allow-credentials: true
access-control-allow-headers: Accept, Accept-Language, Authorization, Content-Language, Content-Type, Stripe-Signature, X-Cron-Secret
access-control-allow-methods: GET, POST, PATCH, DELETE, OPTIONS
access-control-max-age: 600
cf-cache-status: DYNAMIC
rndr-id: 8bdca63e-7312-482e
server: cloudflare
vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers, Access-Control-Request-Private-Network
vary: Accept-Encoding
x-render-origin-server: uvicorn
cf-ray: a718c64388185cf7-DAC
alt-svc: h3=":443"; ma=86400

Disallowed CORS origin
```
- **Observation:** `Access-Control-Allow-Origin` is **NOT** emitted and HTTP `400` (`Disallowed CORS origin`) is returned.

---

## SECTION 2: CODEBASE ARCHITECTURE, HYGIENE & DEAD-CODE SCAN

### 2.1 Directory Tree (Depth 3, Excluding `node_modules`, `.next`, `.venv`, `__pycache__`)
```text
.
./backend
./backend/alembic
./backend/alembic/env.py
./backend/alembic.ini
./backend/alembic/script.py.mako
./backend/alembic/versions
./backend/app
./backend/app/config.py
./backend/app/database.py
./backend/app/deps.py
./backend/app/__init__.py
./backend/app/main.py
./backend/app/middleware.py
./backend/app/models.py
./backend/app/pdf_generator.py
./backend/app/routers
./backend/app/schemas.py
./backend/app/security.py
./backend/.env.example
./backend/pyproject.toml
./backend/requirements-dev.txt
./backend/requirements.txt
./backend/tests
./backend/tests/conftest.py
./backend/tests/test_auth_security.py
./backend/tests/test_billing_and_alerts.py
./backend/tests/test_crud_and_limits.py
./backend/tests/test_health_and_migrations.py
./backend/tests/test_security_adversarial.py
./backend/tests/test_uploads_pdf_export.py
./docs
./docs/SQAT_SECURITY_REPORT.md
./e2e
./e2e/live-sqat.mjs
./e2e/package.json
./e2e/package-lock.json
./e2e/sqat.mjs
./frontend
./frontend/.env.example
./frontend/.env.local
./frontend/eslint.config.mjs
./frontend/.gitignore
./frontend/next.config.ts
./frontend/next-env.d.ts
./frontend/package.json
./frontend/package-lock.json
./frontend/postcss.config.mjs
./frontend/src
./frontend/src/app
./frontend/src/components
./frontend/src/lib
./frontend/src/types
./frontend/tailwind.config.ts
./frontend/tsconfig.json
./frontend/tsconfig.tsbuildinfo
./README.md
./render.yaml
```

### 2.2 Static Check Results

| Tool | Scope | Status | Exact Output / Counts |
| :--- | :--- | :---: | :--- |
| `npm run typecheck` (`tsc --noEmit`) | `frontend/` | **PASS** | `0` errors, `0` warnings |
| `npm run lint` (`next lint`) | `frontend/` | **PASS** | `0` errors, `0` warnings (note: deprecation notice that `next lint` will be removed in Next.js 16) |
| `npm run build` (`next build`) | `frontend/` | **PASS** | Verified in CI run `52519442986` (`16/16` static routes; not re-run in read-only audit to avoid mutating `.next`) |
| `ruff check app tests` | `backend/` | **PASS** | `All checks passed!` (`0` errors, `0` warnings) |
| `flake8` | `backend/` | **NOT VERIFIED** | Binary not installed in environment |
| `mypy` | `backend/` | **NOT VERIFIED** | Binary not installed in environment |

### 2.3 Repository Grep Scans

| Pattern | Scope | Matches (`file:line`) |
| :--- | :--- | :--- |
| `mock\|dummy\|lorem\|example\.com\|TODO\|FIXME` | `frontend/src`, `backend/app` | `NONE` |
| `placeholder=` (HTML input hint attributes) | `frontend/src` | `23` attributes (normal form input UX hints) |
| `console\.log\(` | `frontend/src` | `NONE` |
| `\bprint\(` | `backend/app` | `NONE` |
| `dangerouslySetInnerHTML\|innerHTML` | `frontend/src` | `NONE` |
| `f"SELECT\|f'SELECT\|f"DELETE\|f"UPDATE\|\.format\(` | `backend/app` | `NONE` |

---

## SECTION 3: DESIGN & ANTI-"VIBE-CODE" FORENSIC AUDIT (CHROME REMOTE CONTROL)

### 3.1 Live Route HTTP Statuses
| Route | HTTP Status | Result |
| :--- | :---: | :---: |
| `/` | `200` | PASS |
| `/login` | `200` | PASS |
| `/register` | **`404`** | **FAIL** (signup is a tab inside `/login` and `/sign-in`; standalone `/register` route does not exist) |
| `/app` (authenticated) | `200` | PASS |

### 3.2 Real Computed CSS Styles (Extracted via Playwright `getComputedStyle`)

**Route `/`:**
| Element | `fontFamily` | `fontSize` / `fontWeight` | `backgroundColor` | `color` | `border` | `boxShadow` | `borderRadius` | `fontVariantNumeric` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `body` | `Inter, system-ui, -apple-system, sans-serif` | `16px` / `400` | `rgb(248, 250, 252)` (`#F8FAFC`) | `rgb(15, 23, 42)` (`#0F172A`) | `0px solid` | `none` | `0px` | `normal` |
| `h1` | `Inter, system-ui, -apple-system, sans-serif` | `46px` / `600` | `rgba(0, 0, 0, 0)` | `rgb(15, 23, 42)` | `0px solid` | `none` | `0px` | `normal` |
| `header a[href="/app"]` (CTA) | `Inter, system-ui, -apple-system, sans-serif` | `13px` / `500` | `rgb(15, 76, 92)` (`#0F4C5C`) | `rgb(255, 255, 255)` | `1px solid rgb(15, 76, 92)` | `none` | `6px` | `normal` |
| `#calculator .grid` (Card) | `Inter, system-ui, -apple-system, sans-serif` | `16px` / `400` | `rgb(255, 255, 255)` (`#FFFFFF`) | `rgb(15, 23, 42)` | `1px solid rgb(226, 232, 240)` (`#E2E8F0`) | `rgb(226, 232, 240) 0px 1px 2px 0px` | `8px` | `normal` |
| `#calculator p.tabular-mono` | `"JetBrains Mono", ui-monospace, ...` | `11px` / `500` | `rgba(0, 0, 0, 0)` | `rgb(15, 76, 92)` | `0px solid` | `none` | `0px` | `tabular-nums` |

**Route `/app` (Authenticated):**
| Element | `fontFamily` | `fontSize` / `fontWeight` | `backgroundColor` | `color` | `border` | `boxShadow` | `borderRadius` | `fontVariantNumeric` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `body` | `Inter, system-ui, -apple-system, sans-serif` | `16px` / `400` | `rgb(248, 250, 252)` | `rgb(15, 23, 42)` | `0px solid` | `none` | `0px` | `normal` |
| `header button.bg-brand` | `Inter, system-ui, -apple-system, sans-serif` | `13px` / `500` | `rgb(15, 76, 92)` | `rgb(255, 255, 255)` | `1px solid rgb(15, 76, 92)` | `none` | `6px` | `normal` |
| `main section .bg-surface` | `Inter, system-ui, -apple-system, sans-serif` | `16px` / `400` | `rgb(255, 255, 255)` | `rgb(15, 23, 42)` | `1px solid rgb(226, 232, 240)` | `rgb(226, 232, 240) 0px 1px 2px 0px` | `8px` | `normal` |
| `main section p.tabular-mono` (KPI) | `"JetBrains Mono", ui-monospace, ...` | `26px` / `600` | `rgba(0, 0, 0, 0)` | `rgb(15, 23, 42)` | `0px solid` | `none` | `0px` | `tabular-nums` |

### 3.3 Anti-"Vibe-Code" DOM Scan

| Route | `linear-gradient` | `radial-gradient` | `backdrop-filter` | Vanity Claims | Broken Images | Emojis in UI Chrome |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | `0` | `0` | `0` | `0` (`[]`) | `0` (`[]`) | `0` (`[]`) |
| `/app` | `0` | `0` | `0` | `0` (`[]`) | `0` (`[]`) | `0` (`[]`) |

**Navbar & Footer Links Checked:**
- Header (7 links): `/` (`200`), `#product` (`ANCHOR_OK`), `#security` (`ANCHOR_OK`), `#pricing` (`ANCHOR_OK`), `#changelog` (`ANCHOR_OK`), `/login` (`200`), `/app` (`200`).
- Footer (8 anchor links): `#product` (`ANCHOR_OK`), `#calculator` (`ANCHOR_OK`), `#pricing` (`ANCHOR_OK`), `#changelog` (`ANCHOR_OK`), `/app` (`200`), `/app/subscriptions` (`200`), `/app/warranties` (`200`), `/login` (`200`).
- Footer legal items are `<button>` elements (opening in-page modal dialogs, NOT crawlable URLs): `["Privacy Policy", "Terms of Service", "Security Disclosure", "Data Export Guarantee", "Status"]`.

### 3.4 Viewport Layout Integrity & Screenshots

| Route | Viewport | `scrollWidth` | `innerWidth` | `overflowPx` | Off-screen Buttons / Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `/` | `1440x900` | `1440` | `1440` | `0` | None |
| `/` | `768x1024` | `768` | `768` | `0` | None |
| `/` | `390x844` | `390` | `390` | `0` | 3× `Cancel` buttons at `right: 574px` inside `overflow-x-auto` table wrapper (scrollable inside card, no page overflow) |
| `/login` | `1440x900` | `1440` | `1440` | `0` | None |
| `/login` | `768x1024` | `768` | `768` | `0` | None |
| `/login` | `390x844` | `390` | `390` | `0` | None |
| `/app` | `1440x900` | `1440` | `1440` | `0` | None |
| `/app` | `768x1024` | `768` | `768` | `0` | None |
| `/app` | `390x844` | `390` | `390` | `0` | None |

**Saved Full-Page Screenshots:**
- `docs/audit-screenshots/desktop-home.png` (`1440×900`) — Visually verified: crisp hairline Swiss-fintech layout, clean tables, zero clipping.
- `docs/audit-screenshots/mobile-home.png` (`390×844`) — Visually verified: clean mobile stack, zero page overflow, horizontal scroll containers on feature micro-tables.
- `docs/audit-screenshots/desktop-app.png` (`1440×900`) — Visually verified: KPI tiles, urgent/upcoming/safe timeline strips rendered cleanly. **Two visual defects noted:** (1) Recharts bar chart was still empty mid-animation when screenshot fired at `+800ms` (whereas `mobile-app.png` shows the rendered `Jan '27` `$29.00` bar); (2) pluralization bug reads `"1 subscriptions tracked"` and `"1 assets archived"`.
- `docs/audit-screenshots/mobile-app.png` (`390×844`) — Visually verified: clean single-column stack, crisp `Jan '27` teal bar rendered, same pluralization bug (`1 subscriptions tracked`, `1 assets archived`), document row displays `—` with no inline action button.

---

## SECTION 4: DATABASE, API, BILLING & BUSINESS LOGIC AUDIT

### 4.1 Alembic Status & Live PostgreSQL Schema (`clearline_saas`)
- **`alembic heads`:** `0001_initial_schema (head)`
- **`alembic_version` on live Render DB:** `['0001_initial_schema']`

**Tables & Row Counts (Live Render DB):**
| Table | Live Row Count | Note |
| :--- | :---: | :--- |
| `alembic_version` | `1` | Head revision `0001_initial_schema` |
| `users` | `1` | Orphan row from earlier pre-`DELETE /auth/me` smoke test |
| `households` | `1` | Associated with above orphan row |
| `household_members` | `1` | Associated with above orphan row |
| `refresh_tokens` | `1` | Associated with above orphan row |
| `subscriptions` | `0` | Clean |
| `warranties` | `0` | Clean |
| `documents` | `0` | Clean |
| `alert_logs` | `0` | Clean |
| `stripe_events` | `0` | Clean |

**Keys & Foreign Keys:**
- `users.id` (PK)
- `households.id` (PK), `households.owner_id -> users.id` (FK)
- `household_members.id` (PK), `household_id -> households.id` (FK), `user_id -> users.id` (FK), `UNIQUE (household_id, email)`, `UNIQUE (invite_token_hash)`
- `subscriptions.id` (PK), `owner_id -> users.id` (FK), `household_id -> households.id` (FK)
- `warranties.id` (PK), `owner_id -> users.id` (FK), `household_id -> households.id` (FK)
- `documents.id` (PK), `owner_id -> users.id` (FK), `household_id -> households.id` (FK)
- `alert_logs.id` (PK), `user_id -> users.id` (FK), `UNIQUE (idempotency_key)`
- `refresh_tokens.id` (PK), `user_id -> users.id` (FK), `UNIQUE (token_hash)`
- `stripe_events.event_id` (PK)

**B-Tree Indexes (Highlights & Redundancy Flag):**
- All PKs and FKs (`owner_id`, `household_id`, `user_id`) have B-tree indexes.
- Domain indexes: `ix_users_email` (UNIQUE), `ix_users_stripe_customer_id`, `ix_subscriptions_next_billing_date`, `ix_subscriptions_status`, `ix_warranties_warranty_expiry_date`, `ix_documents_doc_type`, `ix_documents_expiry_date`, `alert_logs_idempotency_key_key` (UNIQUE).
- **Redundant duplicate index detected on `refresh_tokens`:** Both `ix_refresh_tokens_token_hash` AND `refresh_tokens_token_hash_key` exist as unique B-tree indexes on `public.refresh_tokens (token_hash)`.

### 4.2 `EXPLAIN ANALYZE` on Dashboard Summary Queries (Live Render Postgres)
| Query Table | Plan Node | Index Used | Planning Time | Execution Time |
| :--- | :--- | :--- | :---: | :---: |
| `household_members` (`WHERE user_id = ...`) | `Index Scan` | `ix_household_members_user_id` | `0.114 ms` | **`0.025 ms`** |
| `subscriptions` (`WHERE owner_id = ...`) | `Index Scan` | `ix_subscriptions_owner_id` | `0.078 ms` | **`0.055 ms`** |
| `warranties` (`WHERE owner_id = ...`) | `Index Scan` | `ix_warranties_owner_id` | `0.103 ms` | **`0.034 ms`** |
| `documents` (`WHERE owner_id = ...`) | `Index Scan` | `ix_documents_owner_id` | `0.129 ms` | **`0.062 ms`** |

*Note:* Zero sequential scans occurred on user-owned tables. Because tables currently hold `0–1` rows, these timings represent baseline index lookup overhead only and should be re-measured at production scale (10k+ rows).

### 4.3 Database Connection Pool (`backend/app/database.py:22-36`)
```python
    22	
    23	def get_engine() -> AsyncEngine:
    24	    global _engine
    25	    if _engine is None:
    26	        settings = get_settings()
    27	        _engine = create_async_engine(
    28	            settings.async_database_url,
    29	            pool_pre_ping=True,
    30	            pool_size=5,
    31	            max_overflow=10,
    32	        )
    33	    return _engine
```

### 4.4 Complete FastAPI Route Table (Extracted via `app.openapi()` — 37 Operations / 26 Paths)
| Method | Path | Auth Required | Rate Limited | Explicit Response Schema |
| :--- | :--- | :---: | :---: | :---: |
| `GET` | `/health` | NO (public liveness) | NO | NO (raw dict) |
| `GET` | `/ready` | NO (public readiness) | NO | NO (raw dict) |
| `POST` | `/api/v1/auth/register` | NO (public) | YES (IP + acct) | YES (`AuthTokenResponse`) |
| `POST` | `/api/v1/auth/login` | NO (public) | YES (IP + acct) | YES (`AuthTokenResponse`) |
| `POST` | `/api/v1/auth/refresh` | Cookie (`clearline_refresh`) | YES (IP) | YES (`AuthTokenResponse`) |
| `POST` | `/api/v1/auth/logout` | Cookie (`clearline_refresh`) | NO | NO (raw dict) |
| `GET` | `/api/v1/auth/me` | YES (Bearer JWT) | NO | YES (`UserResponse`) |
| `DELETE` | `/api/v1/auth/me` | YES (Bearer JWT) | NO | NO (`204`) |
| `GET` | `/api/v1/dashboard/summary` | YES | NO | YES (`DashboardSummaryResponse`) |
| `GET` | `/api/v1/subscriptions` | YES | NO | NO (raw dict) |
| `POST` | `/api/v1/subscriptions` | YES | NO | YES (`SubscriptionResponse`) |
| `GET` | `/api/v1/subscriptions/{subscription_id}` | YES (RBAC) | NO | YES (`SubscriptionResponse`) |
| `PATCH` | `/api/v1/subscriptions/{subscription_id}` | YES (RBAC) | NO | YES (`SubscriptionResponse`) |
| `DELETE` | `/api/v1/subscriptions/{subscription_id}` | YES (RBAC) | NO | NO (`204`) |
| `GET` | `/api/v1/warranties` | YES | NO | NO (raw dict) |
| `POST` | `/api/v1/warranties` | YES | NO | YES (`WarrantyResponse`) |
| `GET` | `/api/v1/warranties/{warranty_id}` | YES (RBAC) | NO | YES (`WarrantyResponse`) |
| `PATCH` | `/api/v1/warranties/{warranty_id}` | YES (RBAC) | NO | YES (`WarrantyResponse`) |
| `DELETE` | `/api/v1/warranties/{warranty_id}` | YES (RBAC) | NO | NO (`204`) |
| `POST` | `/api/v1/warranties/{warranty_id}/receipt` | YES (RBAC) | YES (IP + user) | YES (`WarrantyResponse`) |
| `GET` | `/api/v1/warranties/{warranty_id}/receipt` | YES (RBAC) | NO | Binary `FileResponse` |
| `GET` | `/api/v1/warranties/{warranty_id}/claim-pdf` | YES (RBAC) | NO | Binary `application/pdf` |
| `GET` | `/api/v1/documents` | YES | NO | NO (raw dict) |
| `POST` | `/api/v1/documents` | YES | NO | YES (`DocumentResponse`) |
| `GET` | `/api/v1/documents/{document_id}` | YES (RBAC) | NO | YES (`DocumentResponse`) |
| `PATCH` | `/api/v1/documents/{document_id}` | YES (RBAC) | NO | YES (`DocumentResponse`) |
| `DELETE` | `/api/v1/documents/{document_id}` | YES (RBAC) | NO | NO (`204`) |
| `GET` | `/api/v1/household` | YES | NO | YES (`HouseholdResponse`) |
| `POST` | `/api/v1/household/invites` | YES | NO | YES (`HouseholdMemberResponse`) |
| `DELETE` | `/api/v1/household/members/{member_id}` | YES | NO | NO (`204`) |
| `GET` | `/api/v1/alerts/logs` | YES | NO | YES (`list[AlertLogResponse]`) |
| `POST` | `/api/v1/internal/run-alerts` | `X-Cron-Secret` (const-time) | NO | NO (raw dict) |
| `GET` | `/api/v1/export/archive` | YES | NO | Binary `application/zip` |
| `GET` | `/api/v1/billing/status` | YES | NO | NO (raw dict) |
| `POST` | `/api/v1/billing/checkout-session` | YES | NO | YES (`BillingSessionResponse`) |
| `POST` | `/api/v1/billing/portal-session` | YES | NO | YES (`BillingSessionResponse`) |
| `POST` | `/api/v1/billing/webhook` | `Stripe-Signature` HMAC | NO | NO (raw dict) |

- All non-public endpoints enforce authentication (`get_current_user`, `X-Cron-Secret`, or `Stripe-Signature`). Verified unauthenticated live call: `GET /api/v1/billing/status` → `HTTP 401`.

### 4.5 Billing & Plan Enforcement Citations
- **Free-tier 5-item cap (server-side):** Defined in `backend/app/config.py:43` (`FREE_PLAN_ITEM_LIMIT: int = 5`), enforced in `backend/app/deps.py:84-98` (`enforce_plan_item_limit`), and called before creation in:
  - `backend/app/routers/subscriptions.py:62`
  - `backend/app/routers/warranties.py:75`
  - `backend/app/routers/documents.py:63`
- **Stripe webhook signature verification & idempotency:**
  - Constant-time HMAC-SHA256 verification: `backend/app/routers/billing.py:21-41`, invoked at `backend/app/routers/billing.py:141`.
  - Event idempotency table `StripeEvent`: `backend/app/models.py:213`, checked at `backend/app/routers/billing.py:161`, persisted at `backend/app/routers/billing.py:194`.
- **Current Stripe mode:** **Test/Sandbox mode** (`STRIPE_TEST_MODE=true`; `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and `STRIPE_PRICE_*` unset on Render).

---

## SECTION 5: SECURITY & OWASP ADVERSARIAL AUDIT

### 5.1 Full Git History Secret Scan
- **`gitleaks`:** `NOT VERIFIED` (`gitleaks` binary not installed on host).
- **Regex scan across `git log -p --all`:** 7 total matches — ALL are local dev/CI placeholder URLs or documentation strings:
  - `line 2827`: `DATABASE_URL: postgresql+asyncpg://clearline:clearline_test_password@localhost:5432/clearline_test` (GitHub Actions CI container)
  - `line 2976`: `DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/clearline_saas` (`.env.example`)
  - `line 2977`: `JWT_SECRET=replace-with-openssl-rand-hex-32` (`.env.example`)
  - `line 2978`: `CRON_SECRET=replace-with-openssl-rand-hex-32` (`.env.example`)
  - `line 3004`: `sqlalchemy.url = postgresql+asyncpg://postgres:postgres@localhost:5432/clearline_saas` (`alembic.ini` default)
  - `line 3390`: docstring comment mentioning `postgres://` normalization
  - `line 3402`: `DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/clearline_saas"` (`config.py` dev default)
- **Zero live production API keys, Stripe keys, JWT secrets, or remote DB passwords found in git history.**

### 5.2 Dependency & SAST Security Scans
- **`pip-audit -r backend/requirements.txt`:** `1` finding (`pillow==13.0.0`, `CVE-2026-137940`, fix versions: none published yet; transitive dep of `reportlab`).
- **`bandit -r backend/app`:** `2,378 LOC` scanned — `Undefined: 0`, `Low: 0`, `Medium: 0`, `High: 0`.
- **`npm audit --omit=dev` (frontend):** `found 0 vulnerabilities`.

### 5.3 Adversarial Pytest Suite (`backend/.venv/bin/pytest -v`)
- **Result:** `15 passed, 0 failed, 3 warnings in 4.21s` (real embedded PostgreSQL `pgserver`).
- Warnings: 3× `httpx` deprecation warning (`Setting per-request cookies=<...> is being deprecated`) in `test_refresh_rotation_and_reuse_detection`.
- All 15 tests passed: `test_register_login_argon2id_and_me`, `test_refresh_rotation_and_reuse_detection`, `test_auth_rate_limiting`, `test_stripe_webhook_signature_and_idempotency`, `test_internal_alerts_cron_secret_and_idempotency`, `test_free_plan_five_item_cap_and_upgrade`, `test_rbac_isolation_and_crud`, `test_health_and_ready`, `test_cors_allowlist`, `test_idor_blocked_across_all_resources`, `test_expired_and_tampered_jwt_and_refresh_family_revocation`, `test_sql_injection_and_mass_assignment_defense`, `test_malicious_file_uploads_rejected`, `test_plan_cap_webhook_forgery_and_account_self_deletion`, `test_receipt_upload_magic_bytes_pdf_and_export`.

---

## SECTION 6: LIVE E2E SQAT, WCAG 2.2 ACCESSIBILITY & PERFORMANCE

### 6.1 Live E2E Journey Table (`e2e` Playwright vs Live Vercel + Render)
| Step | Status | Time (ms) | Evidence |
| :--- | :---: | :---: | :--- |
| Register fresh QA user on `/login` | **PASS** | `3146` | Redirected to `/app` (`Your encrypted vault is empty`) |
| Axe-core scan: Add Record drawer open & validation error | **PASS** | `1265` | 0 violations on both states |
| Create Subscription (5-day trial) | **PASS** | `901` | `due=2027-01-03, amount=$29.00` |
| Create Warranty with PNG receipt upload | **PASS** | `6143` | Uploaded PNG + saved warranty `$2,400.00` |
| Create Document (20-day expiry) | **PASS** | `5228` | Passport expiring in 20 days saved |
| Hard reload & verify KPI math + urgent timeline | **PASS** | `1621` | `Monthly=$2.42, Annual=$29.00, Warranty=$2,400, Urgent=5d left` |
| Download Claim PDF (`%PDF-` header) | **PASS** | `695` | `3157 bytes, valid %PDF-` |
| Download Full Export Archive (ZIP w/ JSON + CSV) | **PASS** | `2403` | `vault.json, subscriptions.csv, warranties.csv, documents.csv, receipts/f3e5527d5e0e4ffe9d0dff33d22ab1e3.png` (`subs: 1, wars: 1, docs: 1`) |
| Edit & Cancel Subscription | **PASS** | `3585` | Edited & canceled |
| Delete Document | **PASS** | `2971` | Deleted cleanly |
| Logout & verify `/app` redirects to `/login` | **PASS** | `1777` | Auth guard redirected to `/login` |
| Delete temporary QA user (`DELETE /api/v1/auth/me`) | **PASS** | `2059` | `HTTP 204 deleted` |

### 6.2 Browser Telemetry During E2E Journey
- **`console.error` count:** `0` (`[]`)
- **Uncaught `pageerror` count:** `0` (`[]`)
- **HTTP `>= 400` responses during user journey:** `0` (`[]`)
- **HTTP `>= 400` during intentional route probe:** `1` (`GET https://clearline-saas-blush.vercel.app/register` → `404`)

### 6.3 `@axe-core/playwright` WCAG 2.2 AA Scan Results
| State | Total Violations | Critical / Serious | Details |
| :--- | :---: | :---: | :--- |
| `/` (initial load) | **`1`** | **`1` (serious)** | `color-contrast`: 4 nodes inside unchecked Hero preview rows (`opacity-70`) — `#939eae` on `#ffffff` (`2.71:1`), `#cb8753` on `#fffcf1` (`2.86:1`), `#5ba677` on `#f5fef7` (`2.84:1`); target `4.5:1`. Selectors: `.opacity-70.hover\:opacity-100.sm\:px-4:nth-child(3)` & `:nth-child(4)` |
| `/login` (initial load) | `0` | `0` | Clean |
| `/login` (validation error) | `0` | `0` | Clean |
| `/app` Add Record drawer (open) | `0` | `0` | Clean |
| `/app` Add Record drawer (validation error) | `0` | `0` | Clean |
| `/app` (populated) | `0` | `0` | Clean |

### 6.4 Headless Lighthouse CLI (Live Production)
| Route | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `/` | **96** | **97** | **100** | **100** | `2.3 s` | `0` | `20 ms` |
| `/login` | **96** | **100** | **100** | **100** | `2.2 s` | `0` | `70 ms` |

### 6.5 25-Concurrent-Request Stress Burst (Live Render Backend)
| Endpoint | Requests | HTTP Statuses | 5xx Errors | min (ms) | p50 (ms) | p95 (ms) | max (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `GET /ready` | 25 | `{200: 25}` | `0` | `305.8` | `711.3` | **`1333.0`** | `1379.7` |
| `GET /api/v1/dashboard/summary` | 25 | `{200: 25}` | `0` | `351.7` | `2306.6` | **`3017.6`** | `3431.0` |
- Temporary stress-test user deleted cleanly (`STRESS_USER_CLEANED_HTTP: 204`).

---

## SECTION 7: SEO, LEGAL & LAUNCH READINESS CHECK

| Endpoint / Tag | Status / Value | Assessment |
| :--- | :--- | :---: |
| `GET /robots.txt` | `200` (`Sitemap: https://clearline-saas.vercel.app/sitemap.xml`) | **WARN** (wrong domain; `NEXT_PUBLIC_SITE_URL` unset on Vercel) |
| `GET /sitemap.xml` | `200` (`<loc>https://clearline-saas.vercel.app/</loc>`) | **WARN** (wrong domain; `NEXT_PUBLIC_SITE_URL` unset on Vercel) |
| `GET /privacy` | **`404`** | **FAIL** (served only as footer modal button, not a crawlable page) |
| `GET /terms` | **`404`** | **FAIL** (served only as footer modal button, not a crawlable page) |
| `GET /security` | **`404`** | **FAIL** (exists only as `#security` hash anchor on `/`) |
| `GET /register` | **`404`** | **FAIL** (signup is a tab inside `/login` / `/sign-in`) |
| `GET /login` | `200` | PASS |
| `GET /sign-in` | `200` | PASS |
| `<title>` (`/`) | `Clearline — Personal & Household Obligation Ledger` | PASS |
| `<meta name="description">` (`/`) | Present (177 chars) | PASS |
| `<link rel="canonical">` (`/` & `/login`) | **`null` (missing)** | **FAIL** |
| `og:title` / `og:description` (`/`) | Present | PASS |
| `og:url` (`/`) | `https://clearline-saas.vercel.app` | **WARN** (mismatch with `clearline-saas-blush.vercel.app`) |
| `og:image` (`/`) | **`null` (missing)** | **WARN** |

---

## SECTION 8: RAW DEFECT LEDGER (UNFILTERED)

| ID | Category | Severity | Location (File:Line or Live URL) | Exact Observed Evidence |
| :--- | :--- | :---: | :--- | :--- |
| `DEF-01` | Billing / Production | **P1** | Render `srv-dcpq24e8bjmc73fd635g` | `STRIPE_TEST_MODE=true`; `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, and all `STRIPE_PRICE_*` env vars are missing. Live Checkout/Portal return sandbox responses; webhook endpoint returns `503`. |
| `DEF-02` | Alerts / Production | **P1** | Render `srv-dcpq24e8bjmc73fd635g` | `RESEND_API_KEY` and `EMAIL_FROM` are missing; no external cron scheduler configured for `POST /api/v1/internal/run-alerts`. Alert emails only log as `logged_sandbox`. |
| `DEF-03` | Data Durability | **P1** | `backend/app/routers/warranties.py:29` | Uploaded receipts are written to local ephemeral disk (`UPLOAD_DIR=./uploads`). Render container restarts/redeploys wipe uploaded files. Must migrate to S3/R2 before paid traffic. |
| `DEF-04` | Accessibility (WCAG 2.2 AA) | **P2** | `frontend/src/components/marketing/HeroSection.tsx` (unchecked rows) | `@axe-core/playwright` reported `1` **serious** violation (`color-contrast`) on `/` initial load: 4 nodes with `opacity-70` measured `2.71:1`, `2.86:1`, `2.71:1`, `2.84:1` (required `4.5:1`). |
| `DEF-05` | Performance / Load | **P2** | `https://clearline-api.onrender.com` | 25-concurrent burst exceeded 500ms p95 target: `/ready` p95 = `1333.0 ms`, `/api/v1/dashboard/summary` p95 = `3017.6 ms` (0 errors, free-tier 0.1 vCPU + cross-continent RTT). |
| `DEF-06` | Security / Scaling | **P2** | `backend/app/security.py:118` | `SlidingWindowRateLimiter` is in-memory per process; limits reset on restart and are not shared across multiple replicas/workers. |
| `DEF-07` | Routing / Legal | **P2** | `https://clearline-saas-blush.vercel.app/{privacy,terms,security}` | Standalone routes `/privacy`, `/terms`, and `/security` all return HTTP `404` (only accessible via footer modal buttons or `/#security` anchor). Required as standalone URLs for Stripe/legal compliance. |
| `DEF-08` | Routing / Auth UX | **P2** | `https://clearline-saas-blush.vercel.app/register` | Direct navigation to `/register` returns HTTP `404` (registration is only available via tab switch inside `/login` and `/sign-in`). |
| `DEF-09` | SEO / Config | **P2** | Vercel env + `frontend/src/app/{sitemap.ts,robots.ts,layout.tsx}` | `NEXT_PUBLIC_SITE_URL` is unset on Vercel, causing `sitemap.xml`, `robots.txt`, and `og:url` to emit `https://clearline-saas.vercel.app` instead of live `https://clearline-saas-blush.vercel.app`. |
| `DEF-10` | Dependency CVE | **P2** | `backend/requirements.txt` (`pillow==13.0.0`) | `pip-audit` reports `CVE-2026-137940` on `pillow==13.0.0` (transitive via `reportlab`; no upstream fix version available yet). |
| `DEF-11` | SEO | **P3** | `frontend/src/app/layout.tsx` | `<link rel="canonical">` and `og:image` are missing on `/` and `/login`. |
| `DEF-12` | Database Hygiene | **P3** | Live Postgres `public.refresh_tokens` | Duplicate unique B-tree indexes exist on `token_hash`: both `ix_refresh_tokens_token_hash` and `refresh_tokens_token_hash_key`. |
| `DEF-13` | Database Hygiene | **P3** | Live Postgres `users` / `households` / `refresh_tokens` | 1 orphan test account row remains from the pre-`DELETE /api/v1/auth/me` deployment smoke check (`users: 1, households: 1, household_members: 1, refresh_tokens: 1`). |
| `DEF-14` | API Spec Hygiene | **P3** | `backend/app/routers/{subscriptions,warranties,documents,billing,alerts,auth,health}.py` | 9 JSON endpoints omit explicit Pydantic `response_model` declarations (`GET /subscriptions`, `GET /warranties`, `GET /documents`, `GET /billing/status`, `POST /billing/webhook`, `POST /internal/run-alerts`, `POST /auth/logout`, `/health`, `/ready`). |
| `DEF-15` | UI Polish / Copy | **P3** | `frontend/src/app/app/page.tsx` (`desktop-app.png` / `mobile-app.png`) | Hardcoded plural nouns display `"1 subscriptions tracked"` and `"1 assets archived"`; document timeline row shows `—` with no inline action button. |
| `DEF-16` | UI Chart Timing | **P3** | `frontend/src/components/app/CashflowChart.tsx` (`desktop-app.png`) | Recharts initial grow animation leaves the chart area visibly empty at `+800ms` post-reload on desktop capture (renders properly after animation completes on `mobile-app.png`). |
| `DEF-17` | Mobile Micro-Table | **P3** | `frontend/src/components/marketing/ArchitectureShowcase.tsx` | At `390×844`, 3 `Cancel` buttons sit at `right: 574px` inside an `overflow-x-auto` table container (page itself has `0px` overflow, but buttons require horizontal scroll inside the card). |
| `DEF-18` | Git / Workspace Hygiene | **P3** | `backend/app/__init__.py`, `backend/app/routers/__init__.py`, `frontend/tsconfig.tsbuildinfo` | Two `__init__.py` files show `+1` unstaged newline diff; `frontend/tsconfig.tsbuildinfo` is tracked in git and dirtied by `tsc --noEmit`. |
| `DEF-19` | Test Warning | **P3** | `backend/tests/test_auth_security.py` | `pytest` emits 3× `httpx` `DeprecationWarning` for per-request `cookies=<...>`. |
| `DEF-20` | Tooling / Not Verified | **P3** | Audit host CLI | `gitleaks`, `mypy`, and `flake8` are not installed on the audit host (`NOT VERIFIED`); secret scan fell back to `git log -p --all` PCRE regex scan and backend static check used `ruff` + `bandit`. |
| `DEF-21` | Frontend Tooling | **P3** | `frontend/package.json` | `next lint` prints deprecation notice stating it will be removed in Next.js 16. |
