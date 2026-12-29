# Clearline API Reference (`v1.0.3`)

- **Production:** `https://clearline-api.onrender.com` · **Local:** `http://127.0.0.1:8000` (`/docs` disabled in prod)
- **Schema revision:** `0002_receipts_and_index_cleanup`

## Auth & Security Controls
- **Bearer JWT:** `Authorization: Bearer <token>` (HS256, 15m TTL, memory-only in browser).
- **Refresh Cookie:** `clearline_refresh` (`HttpOnly`, `Secure`, `Path=/api/v1/auth`, SHA-256 hashed in `refresh_tokens`, replay revokes entire user session family).
- **CSRF (`app/sessions.py`):** In `ENV=production`, `/auth/refresh` and `/auth/logout` require a valid `Origin` or `Referer` matching `CORS_ORIGINS` (`HTTP 403` if missing or untrusted).
- **Webhooks / Cron:** `stripe.Webhook.construct_event` (`Stripe-Signature`, `400` if unset/invalid, `stripe_events` dedupe); `secrets.compare_digest` on `X-Cron-Secret`.
- **Rate Limits:** Auth `25/60s`, Upload `20/60s`, Claim PDF `15/60s`, Archive Export `5/60s`, Household Invites `10/3600s` (Redis when `REDIS_URL` set, else in-memory).

## Endpoints
| Domain | Method & Path | Auth | Notes |
| --- | --- | --- | --- |
| Health | `GET /health`, `GET /ready` | Public | Liveness & live Postgres `SELECT 1` readiness |
| Auth | `POST /api/v1/auth/register`, `POST /api/v1/auth/login` | Public | Argon2id hash, sets refresh cookie |
| Auth | `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout` | Cookie + Origin | Rotation, reuse revocation, strict CSRF |
| Auth | `GET /api/v1/auth/me`, `DELETE /api/v1/auth/me` | Bearer | Profile / `delete_user_account()` cascade + receipt wipe |
| Dashboard | `GET /api/v1/dashboard/summary` | Bearer | KPIs, 14d timeline, 6-month cashflow, plan cap |
| Subscriptions | `GET,POST /api/v1/subscriptions` · `GET,PATCH,DELETE /api/v1/subscriptions/{id}` | Bearer | Paginated, scoped `404`, Free 5-item cap (`402`) |
| Warranties | `GET,POST /api/v1/warranties` · `GET,PATCH,DELETE /api/v1/warranties/{id}` | Bearer | Paginated, scoped `404`, Free 5-item cap (`402`) |
| Receipts/PDF | `POST,GET /api/v1/warranties/{id}/receipt` · `GET /api/v1/warranties/{id}/claim-pdf` | Bearer | Pure-Python CRC32/SOF/`%%EOF` (`25 MP`), durable `s3`/`db`, stdlib PDF 1.4 |
| Documents | `GET,POST /api/v1/documents` · `GET,PATCH,DELETE /api/v1/documents/{id}` | Bearer | Paginated, scoped `404`, Free 5-item cap (`402`) |
| Household | `GET /api/v1/household` · `POST /api/v1/household/invites` · `POST /api/v1/household/invites/accept` · `DELETE /api/v1/household/members/{id}` | Bearer | Owner-only mutations, single-use email-bound SHA-256 7d invite hash |
| Export | `GET /api/v1/export/archive` | Bearer | Streaming ZIP (`vault.json`, CSVs, receipts) |
| Billing | `GET /api/v1/billing/status` · `POST /api/v1/billing/{checkout-session,portal-session}` | Bearer | Stripe or sandbox fallback; no client `plan_tier` |
| Billing | `POST /api/v1/billing/webhook` | `Stripe-Signature` | Idempotent `checkout.session.completed` & `subscription.deleted` |
| Alerts | `GET /api/v1/alerts/logs` · `POST /api/v1/internal/run-alerts` *(hidden from OpenAPI)* | Bearer / `X-Cron-Secret` | Resend/sandbox dispatch, unique `idempotency_key` |

## Database ERD (All FKs Indexed w/ Explicit `ON DELETE`)
```mermaid
erDiagram
    users ||--o{ refresh_tokens : has
    users ||--o{ households : owns
    users ||--o{ household_members : joins
    users ||--o{ subscriptions : owns
    users ||--o{ warranties : owns
    users ||--o{ documents : owns
    users ||--o{ alert_logs : receives
    households ||--o{ household_members : contains
    households ||--o{ subscriptions : scopes
    households ||--o{ warranties : scopes
    households ||--o{ documents : scopes
    warranties ||--o| receipt_blobs : stores
    users { uuid id PK; varchar email UK; varchar plan_tier }
    households { uuid id PK; uuid owner_id FK }
    household_members { uuid id PK; uuid household_id FK; uuid user_id FK; varchar invite_token_hash UK }
    subscriptions { uuid id PK; uuid owner_id FK; uuid household_id FK; date next_billing_date; date trial_end_date }
    warranties { uuid id PK; uuid owner_id FK; uuid household_id FK; date warranty_expiry_date }
    receipt_blobs { uuid warranty_id PK_FK; varchar storage_key UK; bytea data }
    documents { uuid id PK; uuid owner_id FK; uuid household_id FK; date expiry_date }
    alert_logs { uuid id PK; uuid user_id FK; varchar idempotency_key UK }
    refresh_tokens { uuid id PK; uuid user_id FK; varchar token_hash UK }
    stripe_events { varchar event_id PK; varchar event_type }
```

## Deployment Notes
- **Render (`render.yaml`):** Runs `alembic upgrade head && uvicorn app.main:app`; `STORAGE_BACKEND=auto` defaults to `receipt_blobs` (`db`).
- **Vercel (`frontend/`):** Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SITE_URL`.
- **Docker (`docker-compose.yml`):** Fails fast on missing secrets; Postgres bound to `127.0.0.1:5432`; Alembic manages schema.
