# Clearline Database ERD (`0003_index_trial_end_date`)

Single schema source of truth: `backend/alembic/versions/0001`–`0003`, verified byte-for-logic against `database/schema.sql` by `backend/tests/test_schema_parity.py`.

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

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar plan_tier
        varchar stripe_customer_id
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
    }
    subscriptions {
        uuid id PK
        uuid owner_id FK
        uuid household_id FK
        varchar vendor_name
        int amount_cents
        varchar billing_cycle
        date next_billing_date
        date trial_end_date
        varchar status
    }
    warranties {
        uuid id PK
        uuid owner_id FK
        uuid household_id FK
        varchar item_name
        varchar serial_number
        date warranty_expiry_date
        varchar receipt_storage_key
    }
    receipt_blobs {
        uuid warranty_id PK_FK
        varchar storage_key UK
        varchar content_type
        int byte_size
        bytea data
    }
    documents {
        uuid id PK
        uuid owner_id FK
        uuid household_id FK
        varchar doc_title
        varchar doc_type
        date expiry_date
    }
    alert_logs {
        uuid id PK
        uuid user_id FK
        varchar entity_type
        uuid entity_id
        date trigger_date
        varchar idempotency_key UK
    }
    refresh_tokens {
        uuid id PK
        uuid user_id FK
        varchar token_hash UK
        timestamptz expires_at
        timestamptz revoked_at
    }
    stripe_events {
        varchar event_id PK
        varchar event_type
        timestamptz processed_at
    }
```

## Foreign Keys & `ON DELETE` Rules
| Table | Column | References | `ON DELETE` |
| --- | --- | --- | --- |
| `households` | `owner_id` | `users(id)` | `CASCADE` |
| `household_members` | `household_id` | `households(id)` | `CASCADE` |
| `household_members` | `user_id` | `users(id)` | `SET NULL` |
| `subscriptions` | `owner_id` / `household_id` | `users(id)` / `households(id)` | `CASCADE` / `SET NULL` |
| `warranties` | `owner_id` / `household_id` | `users(id)` / `households(id)` | `CASCADE` / `SET NULL` |
| `receipt_blobs` | `warranty_id` | `warranties(id)` | `CASCADE` |
| `documents` | `owner_id` / `household_id` | `users(id)` / `households(id)` | `CASCADE` / `SET NULL` |
| `alert_logs` | `user_id` | `users(id)` | `CASCADE` |
| `refresh_tokens` | `user_id` | `users(id)` | `CASCADE` |

## Secondary & Unique Indexes
- **Users:** `ix_users_email` (unique), `ix_users_stripe_customer_id`
- **Households:** `ix_households_owner_id`, `ix_household_members_household_id`, `ix_household_members_user_id`, `uq_household_member_email` (unique), `household_members_invite_token_hash_key` (unique)
- **Subscriptions:** `ix_subscriptions_owner_id`, `ix_subscriptions_household_id`, `ix_subscriptions_next_billing_date`, `ix_subscriptions_trial_end_date`, `ix_subscriptions_status`
- **Warranties & Receipts:** `ix_warranties_owner_id`, `ix_warranties_household_id`, `ix_warranties_warranty_expiry_date`, `receipt_blobs_storage_key_key` (unique)
- **Documents:** `ix_documents_owner_id`, `ix_documents_household_id`, `ix_documents_doc_type`, `ix_documents_expiry_date`
- **Alerts & Sessions:** `ix_alert_logs_user_id`, `alert_logs_idempotency_key_key` (unique), `ix_refresh_tokens_user_id`, `refresh_tokens_token_hash_key` (unique)
