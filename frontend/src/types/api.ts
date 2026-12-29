export type BillingCycle = "monthly" | "quarterly" | "yearly" | "trial";
export type SubscriptionStatus = "active" | "paused" | "canceled";
export type DocumentType = "passport" | "insurance" | "license" | "lease" | "domain" | "other";
export type PlanTier = "free" | "personal" | "household";

export interface ApiUser {
  id: string;
  email: string;
  full_name: string;
  currency: string;
  plan_tier: PlanTier;
  email_verified: boolean;
  stripe_customer_id: string | null;
  created_at: string;
}

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: ApiUser;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiSubscription {
  id: string;
  owner_id: string;
  household_id: string | null;
  vendor_name: string;
  category: string;
  amount_cents: number;
  currency: string;
  billing_cycle: BillingCycle;
  next_billing_date: string;
  trial_end_date: string | null;
  auto_renew: boolean;
  status: SubscriptionStatus;
  cancel_url: string | null;
  notes: string | null;
  alert_days_before: number[];
  created_at: string;
  updated_at: string;
}

export interface ApiWarranty {
  id: string;
  owner_id: string;
  household_id: string | null;
  item_name: string;
  brand: string;
  model_number: string | null;
  serial_number: string;
  merchant: string;
  purchase_date: string;
  purchase_price_cents: number;
  currency: string;
  warranty_expiry_date: string;
  return_window_end: string | null;
  receipt_storage_key: string | null;
  receipt_mime_type: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiDocument {
  id: string;
  owner_id: string;
  household_id: string | null;
  doc_title: string;
  doc_type: DocumentType;
  issuer: string;
  identifier_masked: string;
  expiry_date: string;
  renewal_url: string | null;
  attachment_storage_key: string | null;
  alert_days_before: number[];
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface TimelineItem {
  id: string;
  record_id: string;
  entity_type: "subscription" | "warranty" | "document";
  title: string;
  subtitle: string;
  reference: string;
  due_date: string;
  days_remaining: number;
  amount_cents: number | null;
  currency: string;
  action_label: string;
  status: string;
}

export interface CashflowPoint {
  month: string;
  recurring_cents: number;
  annual_cents: number;
  total_cents: number;
}

export interface DashboardSummary {
  monthly_recurring_cents: number;
  annualized_spend_cents: number;
  active_warranty_value_cents: number;
  deadlines_next_14_days: number;
  urgent_timeline: TimelineItem[];
  cashflow_projection: CashflowPoint[];
  counts: {
    subscriptions: number;
    warranties: number;
    documents: number;
    total: number;
  };
  plan_tier: PlanTier;
  free_plan_limit: number;
}

export interface HouseholdMember {
  id: string;
  household_id: string;
  user_id: string | null;
  email: string;
  role: "owner" | "member";
  invite_expires_at: string | null;
  created_at: string;
}

export interface HouseholdResponse {
  id: string;
  name: string;
  owner_id: string;
  members: HouseholdMember[];
}

export interface AlertLog {
  id: string;
  entity_type: string;
  entity_id: string;
  trigger_date: string;
  channel: string;
  status: string;
  idempotency_key: string;
  created_at: string;
}

export interface BillingSessionResponse {
  mode: "stripe" | "sandbox";
  url: string;
  message: string;
}

export interface BillingStatusResponse {
  plan_tier: PlanTier;
  stripe_configured: boolean;
  stripe_test_mode: boolean;
  free_plan_limit: number;
}
