# Clearline API Reference & Architecture

- **Base URL (Production):** `https://clearline-api.onrender.com`
- **Base URL (Local):** `http://127.0.0.1:8000`
- **OpenAPI Spec:** Exposed at `/docs` when `ENV != production` (disabled in production for reduced attack surface).
- **Version:** `1.0.0` (Schema revision `0002_receipts_and_index_cleanup`)

---

## Authentication & Security Model

| Mechanism | Details |
| --- | --- |
| **Access Token** | `Authorization: Bearer <jwt>` — HS256, 15-minute expiry (`ACCESS_TOKEN_EXPIRE_MINUTES`). Stored in browser memory only. |
| **Refresh Cookie** | `clearline_refresh` — opaque 48-byte URL-safe token hashed with SHA-256 in `refresh_tokens`. Cookie flags: `HttpOnly`, `Path=/api/v1/auth`, `Secure` (`COOKIE_SECURE=true` in prod), `SameSite=lax` (or `none` cross-site). Replaying a rotated/revoked token revokes **all** sessions for that user. |
| **CSRF Defense** | When `ENV=production`, `POST /api/v1/auth/refresh` and `POST /api/v1/auth/logout` verify the `Origin` (or `Referer`) header matches `CORS_ORIGINS`; mismatches return `HTTP 403` (`CSRF_ORIGIN_MISMATCH`). |
| **Stripe Webhook** | `Stripe-Signature` header verified with constant-time HMAC-SHA256 (`t=...,v1=...`, 300s tolerance). Deduplicated in `stripe_events`. |
| **Internal Cron** | `X-Cron-Secret` header matched in constant time (`hmac.compare_digest`) against `CRON_SECRET`. |
| **Rate Limits** | `SlidingWindowRateLimiter` (Redis sorted sets when `REDIS_URL` is configured, else in-memory): Auth `25/60s` per IP/email, Upload `20/60s` per IP/user, Claim PDF `15/60s` per user, Export Archive `5/60s` per user, Household Invites `10/3600s` per user. |

---

## Endpoint Catalog

### Health
| Method | Path | Auth | Response | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/health` | Public | `HealthResponse` | Liveness check (`{"status":"ok","service":"clearline-api"}`). |
| `GET` | `/ready` | Public | `ReadyResponse` | Readiness check executing `SELECT 1` against PostgreSQL (`503` if disconnected). |

### Authentication (`/api/v1/auth`)
| Method | Path | Auth | Request Body | Response | Notes |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | `RegisterRequest` | `201 AuthTokenResponse` | Argon2id hash, creates default household + owner row, sets refresh cookie. |
| `POST` | `/api/v1/auth/login` | Public | `LoginRequest` | `200 AuthTokenResponse` | Verifies Argon2id hash, sets rotating refresh cookie. |
| `POST` | `/api/v1/auth/refresh` | Cookie + Origin | — | `200 AuthTokenResponse` | Rotates refresh cookie; detects replay and revokes entire session family. |
| `POST` | `/api/v1/auth/logout` | Cookie + Origin | — | `200 LogoutResponse` | Revokes current refresh token and clears cookie. |
| `GET` | `/api/v1/auth/me` | Bearer | — | `200 UserResponse` | Returns authenticated user profile. |
| `DELETE` | `/api/v1/auth/me` | Bearer | — | `204 No Content` | Deletes stored receipts and cascades deletion across user vault data. |

### Dashboard (`/api/v1/dashboard`)
| Method | Path | Auth | Response | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/dashboard/summary` | Bearer | `200 DashboardSummaryResponse` | Returns monthly/annualized spend, active warranty value, 14-day urgent timeline, 6-month cashflow projection, counts, and plan cap. |

### Subscriptions (`/api/v1/subscriptions`)
| Method | Path | Auth | Params / Body | Response | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/subscriptions` | Bearer | `?search=&status=&billing_cycle=&limit=&offset=` | `200 PaginatedSubscriptionsResponse` | Scoped to user + household membership. |
| `POST` | `/api/v1/subscriptions` | Bearer | `SubscriptionCreate` | `201 SubscriptionResponse` | Enforces Free 5-item cap (`HTTP 402`). |
| `GET` | `/api/v1/subscriptions/{subscription_id}` | Bearer | Path UUID | `200 SubscriptionResponse` | RBAC owner/household check (`403` on IDOR). |
| `PATCH` | `/api/v1/subscriptions/{subscription_id}` | Bearer | `SubscriptionUpdate` | `200 SubscriptionResponse` | `extra="forbid"` blocks mass assignment. |
| `DELETE` | `/api/v1/subscriptions/{subscription_id}` | Bearer | Path UUID | `204 No Content` | Permanently removes record. |

### Warranties & Receipts (`/api/v1/warranties`)
| Method | Path | Auth | Params / Body | Response | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/warranties` | Bearer | `?search=&limit=&offset=` | `200 PaginatedWarrantiesResponse` | Ordered by warranty expiry ascending. |
| `POST` | `/api/v1/warranties` | Bearer | `WarrantyCreate` | `201 WarrantyResponse` | Enforces Free 5-item cap (`HTTP 402`). |
| `GET` | `/api/v1/warranties/{warranty_id}` | Bearer | Path UUID | `200 WarrantyResponse` | RBAC owner/household check. |
| `PATCH` | `/api/v1/warranties/{warranty_id}` | Bearer | `WarrantyUpdate` | `200 WarrantyResponse` | Partial update. |
| `DELETE` | `/api/v1/warranties/{warranty_id}` | Bearer | Path UUID | `204 No Content` | Deletes stored receipt object + row. |
| `POST` | `/api/v1/warranties/{warranty_id}/receipt` | Bearer | `multipart/form-data` (`file`) | `200 WarrantyResponse` | Validates magic bytes (`PNG`/`JPEG`/`PDF`), Pillow cap (`25 MP`, `8192 px`), `10 MB` max (`413`). Writes to `s3` or `receipt_blobs`. |
| `GET` | `/api/v1/warranties/{warranty_id}/receipt` | Bearer | Path UUID | `200` binary stream | Downloads stored receipt with `Content-Disposition: attachment`. |
| `GET` | `/api/v1/warranties/{warranty_id}/claim-pdf` | Bearer | Path UUID | `200 application/pdf` | Rate-limited `15/min`. Generates ReportLab Claim Packet PDF (`%PDF-`). |

### Critical Documents (`/api/v1/documents`)
| Method | Path | Auth | Params / Body | Response | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/documents` | Bearer | `?search=&doc_type=&limit=&offset=` | `200 PaginatedDocumentsResponse` | Ordered by expiry date ascending. |
| `POST` | `/api/v1/documents` | Bearer | `DocumentCreate` | `201 DocumentResponse` | Enforces Free 5-item cap (`HTTP 402`). |
| `GET` | `/api/v1/documents/{document_id}` | Bearer | Path UUID | `200 DocumentResponse` | RBAC owner/household check. |
| `PATCH` | `/api/v1/documents/{document_id}` | Bearer | `DocumentUpdate` | `200 DocumentResponse` | Partial update. |
| `DELETE` | `/api/v1/documents/{document_id}` | Bearer | Path UUID | `204 No Content` | Permanently removes document. |

### Household Vault (`/api/v1/household`)
| Method | Path | Auth | Body | Response | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/household` | Bearer | — | `200 HouseholdResponse` | Auto-provisions owner vault if missing; returns member roster. |
| `POST` | `/api/v1/household/invites` | Bearer | `HouseholdInviteRequest` | `201 HouseholdMemberResponse` | Rate-limited `10/hr`. Stores SHA-256 invite token hash (7-day TTL). |
| `DELETE` | `/api/v1/household/members/{member_id}` | Bearer | Path UUID | `204 No Content` | Removes member; owner removal blocked (`400`). |

### Data Export (`/api/v1/export`)
| Method | Path | Auth | Response | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/export/archive` | Bearer | `200 application/zip` | Rate-limited `5/min`. Streams `vault.json`, `subscriptions.csv`, `warranties.csv`, `documents.csv`, and `receipts/*`. |

### Billing & Stripe Webhooks (`/api/v1/billing`)
| Method | Path | Auth | Body / Header | Response | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/v1/billing/status` | Bearer | — | `200 BillingStatusResponse` | Returns `plan_tier`, `stripe_configured`, `stripe_test_mode`, `free_plan_limit`. |
| `POST` | `/api/v1/billing/checkout-session` | Bearer | `CheckoutSessionRequest` | `200 BillingSessionResponse` | Creates Stripe Checkout Session (or returns `sandbox` fallback URL if keys unset). |
| `POST` | `/api/v1/billing/portal-session` | Bearer | — | `200 BillingSessionResponse` | Creates Stripe Customer Portal session (or `sandbox` fallback). |
| `POST` | `/api/v1/billing/webhook` | `Stripe-Signature` | Raw Stripe event JSON | `200 WebhookResponse` | Verifies HMAC signature (`400` on invalid, `503` if secret unset). Handles `checkout.session.completed` & `customer.subscription.deleted` idempotently via `stripe_events`. |

### Alerts & Internal Cron
| Method | Path | Auth | Response | Notes |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/alerts/logs` | Bearer | `200 list[AlertLogResponse]` | Latest 100 alert log entries for current user. |
| `POST` | `/api/v1/internal/run-alerts` | `X-Cron-Secret` | `200 RunAlertsResponse` | Evaluates due subscriptions, trials, warranties (`30/7/1d`), and documents; dispatches via Resend or logs sandbox status with `idempotency_key` deduplication. |

---

## Database Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ refresh_tokens : "has"
    users ||--o{ households : "owns"
    users ||--o{ household_members : "joins"
    users ||--o{ subscriptions : "owns"
    users ||--o{ warranties : "owns"
    users ||--o{ documents : "owns"
    users ||--o{ alert_logs : "receives"
    households ||--o{ household_members : "contains"
    households ||--o{ subscriptions : "scopes"
    households ||--o{ warranties : "scopes"
    households ||--o{ documents : "scopes"
    warranties ||--o| receipt_blobs : "stores"

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar currency
        varchar plan_tier
        varchar stripe_customer_id
        varchar stripe_subscription_id
        boolean email_verified
        timestamptz created_at
    }
    households {
        uuid id PK
        varchar name
        uuid owner_id FK
        timestamptz created_at
    }
    household_members {
        uuid id PK
        uuid household_id FK
        uuid user_id FK
        varchar email
        varchar role
        varchar invite_token_hash UK
        timestamptz invite_expires_at
        timestamptz created_at
    }
    subscriptions {
        uuid id PK
        uuid owner_id FK
        uuid household_id FK
        varchar vendor_name
        varchar category
        int amount_cents
        varchar currency
        varchar billing_cycle
        date next_billing_date
        date trial_end_date
        boolean auto_renew
        varchar status
        varchar cancel_url
        text notes
        int_array alert_days_before
        timestamptz created_at
        timestamptz updated_at
    }
    warranties {
        uuid id PK
        uuid owner_id FK
        uuid household_id FK
        varchar item_name
        varchar brand
        varchar model_number
        varchar serial_number
        varchar merchant
        date purchase_date
        int purchase_price_cents
        varchar currency
        date warranty_expiry_date
        date return_window_end
        varchar receipt_storage_key
        varchar receipt_mime_type
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    receipt_blobs {
        uuid warranty_id PK_FK
        varchar storage_key UK
        varchar content_type
        int byte_size
        bytea data
        timestamptz created_at
    }
    documents {
        uuid id PK
        uuid owner_id FK
        uuid household_id FK
        varchar doc_title
        varchar doc_type
        varchar issuer
        varchar identifier_masked
        date expiry_date
        varchar renewal_url
        varchar attachment_storage_key
        int_array alert_days_before
        text notes
        timestamptz created_at
        timestamptz updated_at
    }
    alert_logs {
        uuid id PK
        uuid user_id FK
        varchar entity_type
        uuid entity_id
        date trigger_date
        varchar channel
        varchar status
        varchar idempotency_key UK
        timestamptz created_at
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
        varchar user_agent
        varchar ip_address
        timestamptz created_at
    }
    stripe_events {
        varchar event_id PK
        varchar event_type
        timestamptz processed_at
    }
```

---

## Deployment Notes

### Render (Backend + PostgreSQL)
- Uses `render.yaml` (`rootDir: backend`, `buildCommand: pip install -r requirements.txt`, `startCommand: alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- `STORAGE_BACKEND` defaults to `db` (`receipt_blobs`) when S3/R2 env vars are unset so uploads survive container restarts on ephemeral Render disks.
- Required secrets: `DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET`, `CORS_ORIGINS`, `FRONTEND_URL`, `ENV=production`, `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`.

### Vercel (Frontend)
- Root directory: `frontend/`
- Production env vars: `NEXT_PUBLIC_API_URL=https://clearline-api.onrender.com`, `NEXT_PUBLIC_SITE_URL=https://clearline-saas-blush.vercel.app`.
- Automatic static generation for `/`, `/privacy`, `/terms`, `/security`, `/login`, `/register`, `/robots.txt`, `/sitemap.xml`, and `/opengraph-image`.

### Docker Compose (Self-Hosted / VPS)
- `docker compose up --build` starts PostgreSQL 16 (auto-initialized from `database/schema.sql` + `database/seed.sql`), FastAPI on `:8000`, and Next.js on `:3000`.
- Terminate TLS in front of both ports (e.g., Caddy or Nginx) and flip `ENV=production`, `COOKIE_SECURE=true`, and exact HTTPS origins before exposing publicly.
