-- Clearline SaaS — Development-Only Demo Seed Data
-- NEVER load this file automatically in production.
-- Run manually on a local/staging DB AFTER database/schema.sql:
--   psql "$DATABASE_URL" -f database/seed.sql
--
-- Demo account email: demo@clearline.example (plan_tier: household).
-- Use the demo password provided via the reviewer submission form or set a
-- fresh Argon2id hash locally before deploying to any shared environment.

BEGIN;

-- 1. Demo User (Argon2id hash; t=3, m=65536, p=4)
INSERT INTO users (
    id, email, password_hash, full_name, currency, plan_tier,
    stripe_customer_id, stripe_subscription_id, email_verified, created_at
) VALUES (
    '11111111-1111-4111-8111-111111111101',
    'demo@clearline.example',
    '$argon2id$v=19$m=65536,t=3,p=4$q6VmmITV66CHhAGll0PqNg$u2LjprOuaZg4Q7eYgVCp8siEnjpcmHjignUMXX6Q2VE',
    'Clearline Demo',
    'USD',
    'household',
    NULL,
    NULL,
    TRUE,
    NOW()
) ON CONFLICT (email) DO NOTHING;

-- 2. Demo Household & Owner Membership
INSERT INTO households (id, name, owner_id, created_at) VALUES (
    '22222222-2222-4222-8222-222222222201',
    'Clearline Demo Household',
    '11111111-1111-4111-8111-111111111101',
    NOW()
) ON CONFLICT (id) DO NOTHING;

INSERT INTO household_members (
    id, household_id, user_id, email, role, invite_token_hash, invite_expires_at, created_at
) VALUES (
    '22222222-2222-4222-8222-222222222202',
    '22222222-2222-4222-8222-222222222201',
    '11111111-1111-4111-8111-111111111101',
    'demo@clearline.example',
    'owner',
    NULL,
    NULL,
    NOW()
) ON CONFLICT (household_id, email) DO NOTHING;

-- 3. Sample Active Subscriptions (including urgent 5-day free-trial cutoff)
INSERT INTO subscriptions (
    id, owner_id, household_id, vendor_name, category, amount_cents, currency,
    billing_cycle, next_billing_date, trial_end_date, auto_renew, status,
    cancel_url, notes, alert_days_before, created_at, updated_at
) VALUES
(
    '33333333-3333-4333-8333-333333333301',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Linear Plus (Free Trial)',
    'Software',
    9600,
    'USD',
    'trial',
    CURRENT_DATE + 5,
    CURRENT_DATE + 5,
    TRUE,
    'active',
    'https://linear.app/settings/billing',
    'Annual seat converts automatically if not canceled before trial cutoff.',
    ARRAY[30, 7, 1],
    NOW(),
    NOW()
),
(
    '33333333-3333-4333-8333-333333333302',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    '1Password Families',
    'Security',
    499,
    'USD',
    'monthly',
    CURRENT_DATE + 18,
    NULL,
    TRUE,
    'active',
    'https://my.1password.com/billing',
    'Shared household password vault subscription.',
    ARRAY[30, 7, 1],
    NOW(),
    NOW()
),
(
    '33333333-3333-4333-8333-333333333303',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Backblaze Personal Backup',
    'Storage',
    9900,
    'USD',
    'yearly',
    CURRENT_DATE + 95,
    NULL,
    TRUE,
    'active',
    'https://secure.backblaze.com/user_settings.htm',
    'Annual workstation backup renewal.',
    ARRAY[30, 7, 1],
    NOW(),
    NOW()
) ON CONFLICT (id) DO NOTHING;

-- 4. Sample Warranties with Durable PNG Receipt Blobs (70-byte valid 1x1 PNG)
INSERT INTO warranties (
    id, owner_id, household_id, item_name, brand, model_number, serial_number,
    merchant, purchase_date, purchase_price_cents, currency,
    warranty_expiry_date, return_window_end, receipt_storage_key,
    receipt_mime_type, notes, created_at, updated_at
) VALUES
(
    '44444444-4444-4444-8444-444444444401',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'MacBook Pro 14" M4',
    'Apple',
    'MX2H3LL/A',
    'C02YW49PQ05D',
    'Apple Store Fifth Ave',
    CURRENT_DATE - 120,
    239900,
    'USD',
    CURRENT_DATE + 245,
    CURRENT_DATE - 106,
    'demo_macbook_receipt_01.png',
    'image/png',
    'Primary workstation. AppleCare eligible — receipt verified in vault.',
    NOW(),
    NOW()
),
(
    '44444444-4444-4444-8444-444444444402',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Breville Dual Boiler',
    'Breville',
    'BES920XL',
    'BRV-2411-94821',
    'Williams Sonoma',
    CURRENT_DATE - 12,
    169500,
    'USD',
    CURRENT_DATE + 718,
    CURRENT_DATE + 18,
    'demo_breville_receipt_02.png',
    'image/png',
    '2-year manufacturer coverage; retail return window still open.',
    NOW(),
    NOW()
) ON CONFLICT (id) DO NOTHING;

INSERT INTO receipt_blobs (
    warranty_id, storage_key, content_type, byte_size, data, created_at
) VALUES
(
    '44444444-4444-4444-8444-444444444401',
    'demo_macbook_receipt_01.png',
    'image/png',
    70,
    decode('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63fccfc0500f000485018084a98c210000000049454e44ae426082', 'hex'),
    NOW()
),
(
    '44444444-4444-4444-8444-444444444402',
    'demo_breville_receipt_02.png',
    'image/png',
    70,
    decode('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63fccfc0500f000485018084a98c210000000049454e44ae426082', 'hex'),
    NOW()
) ON CONFLICT (warranty_id) DO NOTHING;

-- 5. Sample Critical Documents
INSERT INTO documents (
    id, owner_id, household_id, doc_title, doc_type, issuer, identifier_masked,
    expiry_date, renewal_url, attachment_storage_key, alert_days_before,
    notes, created_at, updated_at
) VALUES
(
    '55555555-5555-4555-8555-555555555501',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'US Passport Book',
    'passport',
    'U.S. Dept. of State',
    'A****4921',
    CURRENT_DATE + 20,
    'https://travel.state.gov/content/travel/en/passports.html',
    NULL,
    ARRAY[180, 90, 30, 7],
    'Keep 6-month travel validity buffer before international bookings.',
    NOW(),
    NOW()
),
(
    '55555555-5555-4555-8555-555555555502',
    '11111111-1111-4111-8111-111111111101',
    '22222222-2222-4222-8222-222222222201',
    'Auto Insurance Policy',
    'insurance',
    'Chubb Personal Risk',
    'POL-****-4419',
    CURRENT_DATE + 45,
    'https://www.chubb.com',
    NULL,
    ARRAY[30, 7, 1],
    'Review deductible and mileage tier before renewal.',
    NOW(),
    NOW()
) ON CONFLICT (id) DO NOTHING;

COMMIT;
