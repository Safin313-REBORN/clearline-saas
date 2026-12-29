import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.config import PASSWORD_MAX, PASSWORD_MIN

BillingCycle = Literal["monthly", "quarterly", "yearly", "trial"]
SubscriptionStatus = Literal["active", "paused", "canceled"]
DocumentType = Literal["passport", "insurance", "license", "lease", "domain", "other"]
PlanTier = Literal["free", "personal", "household"]


# --- Health ---
class HealthResponse(BaseModel):
    status: str
    service: str


class ReadyResponse(BaseModel):
    status: str
    database: str
    service: str


# --- Auth ---
class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=PASSWORD_MIN, max_length=PASSWORD_MAX)
    full_name: str = Field(min_length=1, max_length=160)
    currency: str = Field(default="USD", min_length=3, max_length=3)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    email: str
    full_name: str
    currency: str
    plan_tier: str
    email_verified: bool
    stripe_customer_id: str | None = None
    created_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class LogoutResponse(BaseModel):
    status: str


# --- Pagination Wrapper ---
class PaginatedResponse(BaseModel):
    items: list
    total: int
    limit: int
    offset: int


# --- Subscriptions ---
class SubscriptionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vendor_name: str = Field(min_length=1, max_length=160)
    category: str = Field(default="Software", min_length=1, max_length=80)
    amount_cents: int = Field(ge=0, le=100_000_000)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    billing_cycle: BillingCycle = "monthly"
    next_billing_date: date
    trial_end_date: date | None = None
    auto_renew: bool = True
    status: SubscriptionStatus = "active"
    cancel_url: str | None = Field(default=None, max_length=500)
    notes: str | None = None
    alert_days_before: list[int] = Field(default_factory=lambda: [30, 7, 1])
    household_id: uuid.UUID | None = None


class SubscriptionUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vendor_name: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    amount_cents: int | None = Field(default=None, ge=0, le=100_000_000)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    billing_cycle: BillingCycle | None = None
    next_billing_date: date | None = None
    trial_end_date: date | None = None
    auto_renew: bool | None = None
    status: SubscriptionStatus | None = None
    cancel_url: str | None = Field(default=None, max_length=500)
    notes: str | None = None
    alert_days_before: list[int] | None = None


class SubscriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    household_id: uuid.UUID | None
    vendor_name: str
    category: str
    amount_cents: int
    currency: str
    billing_cycle: str
    next_billing_date: date
    trial_end_date: date | None
    auto_renew: bool
    status: str
    cancel_url: str | None
    notes: str | None
    alert_days_before: list[int]
    created_at: datetime
    updated_at: datetime


# --- Warranties ---
class WarrantyCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_name: str = Field(min_length=1, max_length=200)
    brand: str = Field(default="", max_length=120)
    model_number: str | None = Field(default=None, max_length=120)
    serial_number: str = Field(min_length=1, max_length=120)
    merchant: str = Field(default="", max_length=160)
    purchase_date: date
    purchase_price_cents: int = Field(gt=0, le=1_000_000_000)
    currency: str = Field(default="USD", min_length=3, max_length=3)
    warranty_expiry_date: date
    return_window_end: date | None = None
    notes: str | None = None
    household_id: uuid.UUID | None = None


class WarrantyUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    item_name: str | None = Field(default=None, min_length=1, max_length=200)
    brand: str | None = Field(default=None, max_length=120)
    model_number: str | None = Field(default=None, max_length=120)
    serial_number: str | None = Field(default=None, min_length=1, max_length=120)
    merchant: str | None = Field(default=None, max_length=160)
    purchase_date: date | None = None
    purchase_price_cents: int | None = Field(default=None, gt=0, le=1_000_000_000)
    currency: str | None = Field(default=None, min_length=3, max_length=3)
    warranty_expiry_date: date | None = None
    return_window_end: date | None = None
    notes: str | None = None


class WarrantyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    household_id: uuid.UUID | None
    item_name: str
    brand: str
    model_number: str | None
    serial_number: str
    merchant: str
    purchase_date: date
    purchase_price_cents: int
    currency: str
    warranty_expiry_date: date
    return_window_end: date | None
    receipt_storage_key: str | None
    receipt_mime_type: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime


# --- Documents ---
class DocumentCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    doc_title: str = Field(min_length=1, max_length=200)
    doc_type: DocumentType = "other"
    issuer: str = Field(default="", max_length=160)
    identifier_masked: str = Field(default="", max_length=80)
    expiry_date: date
    renewal_url: str | None = Field(default=None, max_length=500)
    alert_days_before: list[int] = Field(default_factory=lambda: [30, 7, 1])
    notes: str | None = None
    household_id: uuid.UUID | None = None


class DocumentUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    doc_title: str | None = Field(default=None, min_length=1, max_length=200)
    doc_type: DocumentType | None = None
    issuer: str | None = Field(default=None, max_length=160)
    identifier_masked: str | None = Field(default=None, max_length=80)
    expiry_date: date | None = None
    renewal_url: str | None = Field(default=None, max_length=500)
    alert_days_before: list[int] | None = None
    notes: str | None = None


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    household_id: uuid.UUID | None
    doc_title: str
    doc_type: str
    issuer: str
    identifier_masked: str
    expiry_date: date
    renewal_url: str | None
    attachment_storage_key: str | None
    alert_days_before: list[int]
    notes: str | None
    created_at: datetime
    updated_at: datetime


# --- Dashboard ---
class TimelineItem(BaseModel):
    id: str
    record_id: uuid.UUID
    entity_type: Literal["subscription", "warranty", "document"]
    title: str
    subtitle: str
    reference: str
    due_date: date
    days_remaining: int
    amount_cents: int | None
    currency: str
    action_label: str
    status: str


class CashflowPoint(BaseModel):
    month: str
    recurring_cents: int
    annual_cents: int
    total_cents: int


class DashboardSummaryResponse(BaseModel):
    monthly_recurring_cents: int
    annualized_spend_cents: int
    active_warranty_value_cents: int
    deadlines_next_14_days: int
    urgent_timeline: list[TimelineItem]
    cashflow_projection: list[CashflowPoint]
    counts: dict[str, int]
    plan_tier: str
    free_plan_limit: int


# --- Household ---
class HouseholdMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    household_id: uuid.UUID
    user_id: uuid.UUID | None
    email: str
    role: str
    invite_expires_at: datetime | None
    created_at: datetime


class HouseholdResponse(BaseModel):
    id: uuid.UUID
    name: str
    owner_id: uuid.UUID
    members: list[HouseholdMemberResponse]


class HouseholdInviteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    role: Literal["member"] = "member"
    household_id: uuid.UUID | None = None


class HouseholdInviteCreatedResponse(HouseholdMemberResponse):
    invite_token: str


class HouseholdInviteAcceptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    token: str = Field(min_length=16, max_length=256)


# --- Alerts ---
class AlertLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    entity_type: str
    entity_id: uuid.UUID
    trigger_date: date
    channel: str
    status: str
    idempotency_key: str
    created_at: datetime


# --- Billing ---
class CheckoutSessionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    plan: Literal["personal", "household"]
    interval: Literal["monthly", "annual"] = "annual"


class BillingSessionResponse(BaseModel):
    mode: Literal["stripe", "sandbox"]
    url: str
    message: str


class BillingStatusResponse(BaseModel):
    plan_tier: str
    stripe_configured: bool
    stripe_test_mode: bool
    free_plan_limit: int


class WebhookResponse(BaseModel):
    received: bool
    duplicate: bool


class RunAlertsResponse(BaseModel):
    date: str
    dispatched: int
    skipped_idempotent: int


# --- Typed Paginated Lists ---
class PaginatedSubscriptionsResponse(BaseModel):
    items: list[SubscriptionResponse]
    total: int
    limit: int
    offset: int


class PaginatedWarrantiesResponse(BaseModel):
    items: list[WarrantyResponse]
    total: int
    limit: int
    offset: int


class PaginatedDocumentsResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
    limit: int
    offset: int
