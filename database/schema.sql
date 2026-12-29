-- Clearline SaaS — PostgreSQL 16+ Schema
-- Generated to match Alembic revision: 0003_index_trial_end_date
-- Usage on an empty PostgreSQL database:
--   psql "$DATABASE_URL" -f database/schema.sql

BEGIN;

CREATE TABLE users (
    id UUID NOT NULL,
    email VARCHAR(320) NOT NULL,
    password_hash VARCHAR(512) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    plan_tier VARCHAR(24) NOT NULL DEFAULT 'free',
    stripe_customer_id VARCHAR(128),
    stripe_subscription_id VARCHAR(128),
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE UNIQUE INDEX ix_users_email ON users (email);
CREATE INDEX ix_users_stripe_customer_id ON users (stripe_customer_id);

CREATE TABLE households (
    id UUID NOT NULL,
    name VARCHAR(160) NOT NULL,
    owner_id UUID NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT households_pkey PRIMARY KEY (id),
    CONSTRAINT households_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE
);
CREATE INDEX ix_households_owner_id ON households (owner_id);

CREATE TABLE household_members (
    id UUID NOT NULL,
    household_id UUID NOT NULL,
    user_id UUID,
    email VARCHAR(320) NOT NULL,
    role VARCHAR(24) NOT NULL DEFAULT 'member',
    invite_token_hash VARCHAR(128),
    invite_expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT household_members_pkey PRIMARY KEY (id),
    CONSTRAINT household_members_household_id_fkey FOREIGN KEY (household_id) REFERENCES households (id) ON DELETE CASCADE,
    CONSTRAINT household_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT household_members_invite_token_hash_key UNIQUE (invite_token_hash),
    CONSTRAINT uq_household_member_email UNIQUE (household_id, email)
);
CREATE INDEX ix_household_members_household_id ON household_members (household_id);
CREATE INDEX ix_household_members_user_id ON household_members (user_id);

CREATE TABLE subscriptions (
    id UUID NOT NULL,
    owner_id UUID NOT NULL,
    household_id UUID,
    vendor_name VARCHAR(160) NOT NULL,
    category VARCHAR(80) NOT NULL DEFAULT 'Software',
    amount_cents INTEGER NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    billing_cycle VARCHAR(20) NOT NULL DEFAULT 'monthly',
    next_billing_date DATE NOT NULL,
    trial_end_date DATE,
    auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'active',
    cancel_url VARCHAR(500),
    notes TEXT,
    alert_days_before INTEGER[] NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT subscriptions_pkey PRIMARY KEY (id),
    CONSTRAINT subscriptions_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT subscriptions_household_id_fkey FOREIGN KEY (household_id) REFERENCES households (id) ON DELETE SET NULL
);
CREATE INDEX ix_subscriptions_owner_id ON subscriptions (owner_id);
CREATE INDEX ix_subscriptions_household_id ON subscriptions (household_id);
CREATE INDEX ix_subscriptions_next_billing_date ON subscriptions (next_billing_date);
CREATE INDEX ix_subscriptions_trial_end_date ON subscriptions (trial_end_date);
CREATE INDEX ix_subscriptions_status ON subscriptions (status);

CREATE TABLE warranties (
    id UUID NOT NULL,
    owner_id UUID NOT NULL,
    household_id UUID,
    item_name VARCHAR(200) NOT NULL,
    brand VARCHAR(120) NOT NULL DEFAULT '',
    model_number VARCHAR(120),
    serial_number VARCHAR(120) NOT NULL,
    merchant VARCHAR(160) NOT NULL DEFAULT '',
    purchase_date DATE NOT NULL,
    purchase_price_cents INTEGER NOT NULL,
    currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    warranty_expiry_date DATE NOT NULL,
    return_window_end DATE,
    receipt_storage_key VARCHAR(255),
    receipt_mime_type VARCHAR(64),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT warranties_pkey PRIMARY KEY (id),
    CONSTRAINT warranties_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT warranties_household_id_fkey FOREIGN KEY (household_id) REFERENCES households (id) ON DELETE SET NULL
);
CREATE INDEX ix_warranties_owner_id ON warranties (owner_id);
CREATE INDEX ix_warranties_household_id ON warranties (household_id);
CREATE INDEX ix_warranties_warranty_expiry_date ON warranties (warranty_expiry_date);

CREATE TABLE receipt_blobs (
    warranty_id UUID NOT NULL,
    storage_key VARCHAR(255) NOT NULL,
    content_type VARCHAR(64) NOT NULL,
    byte_size INTEGER NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT receipt_blobs_pkey PRIMARY KEY (warranty_id),
    CONSTRAINT receipt_blobs_warranty_id_fkey FOREIGN KEY (warranty_id) REFERENCES warranties (id) ON DELETE CASCADE,
    CONSTRAINT receipt_blobs_storage_key_key UNIQUE (storage_key)
);

CREATE TABLE documents (
    id UUID NOT NULL,
    owner_id UUID NOT NULL,
    household_id UUID,
    doc_title VARCHAR(200) NOT NULL,
    doc_type VARCHAR(32) NOT NULL DEFAULT 'other',
    issuer VARCHAR(160) NOT NULL DEFAULT '',
    identifier_masked VARCHAR(80) NOT NULL DEFAULT '',
    expiry_date DATE NOT NULL,
    renewal_url VARCHAR(500),
    attachment_storage_key VARCHAR(255),
    alert_days_before INTEGER[] NOT NULL,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT documents_pkey PRIMARY KEY (id),
    CONSTRAINT documents_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT documents_household_id_fkey FOREIGN KEY (household_id) REFERENCES households (id) ON DELETE SET NULL
);
CREATE INDEX ix_documents_owner_id ON documents (owner_id);
CREATE INDEX ix_documents_household_id ON documents (household_id);
CREATE INDEX ix_documents_doc_type ON documents (doc_type);
CREATE INDEX ix_documents_expiry_date ON documents (expiry_date);

CREATE TABLE alert_logs (
    id UUID NOT NULL,
    user_id UUID NOT NULL,
    entity_type VARCHAR(32) NOT NULL,
    entity_id UUID NOT NULL,
    trigger_date DATE NOT NULL,
    channel VARCHAR(20) NOT NULL DEFAULT 'email',
    status VARCHAR(32) NOT NULL DEFAULT 'sent',
    idempotency_key VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT alert_logs_pkey PRIMARY KEY (id),
    CONSTRAINT alert_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT alert_logs_idempotency_key_key UNIQUE (idempotency_key)
);
CREATE INDEX ix_alert_logs_user_id ON alert_logs (user_id);

CREATE TABLE refresh_tokens (
    id UUID NOT NULL,
    user_id UUID NOT NULL,
    token_hash VARCHAR(128) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    user_agent VARCHAR(255),
    ip_address VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id),
    CONSTRAINT refresh_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash)
);
CREATE INDEX ix_refresh_tokens_user_id ON refresh_tokens (user_id);

CREATE TABLE stripe_events (
    event_id VARCHAR(128) NOT NULL,
    event_type VARCHAR(128) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT stripe_events_pkey PRIMARY KEY (event_id)
);

-- Stamp Alembic version table so subsequent `alembic upgrade head` is idempotent.
CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL,
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);
INSERT INTO alembic_version (version_num) VALUES ('0003_index_trial_end_date');

COMMIT;
