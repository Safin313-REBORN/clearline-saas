import uuid

import stripe
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import get_db
from app.deps import get_current_user
from app.models import StripeEvent, User
from app.schemas import (
    BillingSessionResponse,
    BillingStatusResponse,
    CheckoutSessionRequest,
    WebhookResponse,
)

router = APIRouter(prefix="/api/v1/billing", tags=["Billing"])


@router.get("/status", response_model=BillingStatusResponse)
async def billing_status(current_user: User = Depends(get_current_user)):
    settings = get_settings()
    return BillingStatusResponse(
        plan_tier=current_user.plan_tier,
        stripe_configured=bool(settings.STRIPE_SECRET_KEY),
        stripe_test_mode=settings.STRIPE_TEST_MODE,
        free_plan_limit=settings.FREE_PLAN_ITEM_LIMIT,
    )


@router.post("/checkout-session", response_model=BillingSessionResponse)
async def create_checkout_session(
    payload: CheckoutSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    price_map = {
        ("personal", "monthly"): settings.STRIPE_PRICE_PERSONAL_MONTHLY,
        ("personal", "annual"): settings.STRIPE_PRICE_PERSONAL_ANNUAL,
        ("household", "monthly"): settings.STRIPE_PRICE_HOUSEHOLD_MONTHLY,
        ("household", "annual"): settings.STRIPE_PRICE_HOUSEHOLD_ANNUAL,
    }
    price_id = price_map.get((payload.plan, payload.interval), "")

    if not settings.STRIPE_SECRET_KEY or not price_id:
        return BillingSessionResponse(
            mode="sandbox",
            url=f"{settings.FRONTEND_URL.rstrip('/')}/app/billing?sandbox=checkout&plan={payload.plan}",
            message=(
                "Stripe test keys/price IDs are not configured in this environment. "
                "Configure STRIPE_SECRET_KEY and STRIPE_PRICE_* to enable live Checkout redirects."
            ),
        )

    stripe.api_key = settings.STRIPE_SECRET_KEY
    session_kwargs: dict[str, object] = {
        "mode": "subscription",
        "line_items": [{"price": price_id, "quantity": 1}],
        "client_reference_id": str(current_user.id),
        "metadata": {"user_id": str(current_user.id), "plan_tier": payload.plan},
        "success_url": f"{settings.FRONTEND_URL.rstrip('/')}/app/billing?checkout=success",
        "cancel_url": f"{settings.FRONTEND_URL.rstrip('/')}/app/billing?checkout=canceled",
    }
    if current_user.stripe_customer_id:
        session_kwargs["customer"] = current_user.stripe_customer_id
    else:
        session_kwargs["customer_email"] = current_user.email
    session = stripe.checkout.Session.create(**session_kwargs)  # type: ignore[arg-type]
    return BillingSessionResponse(
        mode="stripe",
        url=session.url or f"{settings.FRONTEND_URL.rstrip('/')}/app/billing",
        message="Redirecting to Stripe Checkout.",
    )


@router.post("/portal-session", response_model=BillingSessionResponse)
async def create_portal_session(
    current_user: User = Depends(get_current_user),
):
    settings = get_settings()
    if not settings.STRIPE_SECRET_KEY or not current_user.stripe_customer_id:
        return BillingSessionResponse(
            mode="sandbox",
            url=f"{settings.FRONTEND_URL.rstrip('/')}/app/billing?sandbox=portal",
            message=(
                "Billing portal requires an active Stripe customer and STRIPE_SECRET_KEY. "
                "Free Starter accounts can export or manage records directly."
            ),
        )

    stripe.api_key = settings.STRIPE_SECRET_KEY
    portal = stripe.billing_portal.Session.create(
        customer=current_user.stripe_customer_id,
        return_url=f"{settings.FRONTEND_URL.rstrip('/')}/app/billing",
    )
    return BillingSessionResponse(
        mode="stripe",
        url=portal.url,
        message="Redirecting to Stripe Billing Portal.",
    )


@router.post("/webhook", response_model=WebhookResponse)
async def stripe_webhook(
    request: Request,
    stripe_signature: str | None = Header(default=None, alias="Stripe-Signature"),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    raw_body = await request.body()

    if not settings.STRIPE_WEBHOOK_SECRET or not stripe_signature:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "code": "INVALID_SIGNATURE",
                "message": "Stripe webhook secret or signature header is missing.",
            },
        )

    try:
        event = stripe.Webhook.construct_event(
            payload=raw_body,
            sig_header=stripe_signature,
            secret=settings.STRIPE_WEBHOOK_SECRET,
        )
    except (ValueError, stripe.SignatureVerificationError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={"code": "INVALID_SIGNATURE", "message": "Invalid Stripe webhook signature."},
        ) from exc

    event_dict = event.to_dict()
    event_id = str(event_dict.get("id") or "")
    event_type = str(event_dict.get("type") or "")
    if not event_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing event ID.")

    # Idempotency check
    existing_evt = await db.execute(select(StripeEvent).where(StripeEvent.event_id == event_id))
    if existing_evt.scalar_one_or_none() is not None:
        return WebhookResponse(received=True, duplicate=True)

    obj = (event_dict.get("data") or {}).get("object") or {}

    if event_type == "checkout.session.completed":
        user_id_str = (obj.get("metadata") or {}).get("user_id") or obj.get("client_reference_id")
        plan_tier = (obj.get("metadata") or {}).get("plan_tier") or "personal"
        if plan_tier not in ("personal", "household"):
            plan_tier = "personal"
        if user_id_str:
            try:
                user_uuid = uuid.UUID(str(user_id_str))
                res = await db.execute(select(User).where(User.id == user_uuid))
                user = res.scalar_one_or_none()
                if user is not None:
                    user.plan_tier = plan_tier
                    if obj.get("customer"):
                        user.stripe_customer_id = str(obj["customer"])
                    if obj.get("subscription"):
                        user.stripe_subscription_id = str(obj["subscription"])
            except ValueError:
                pass
    elif event_type == "customer.subscription.deleted":
        cust_id = obj.get("customer")
        if cust_id:
            res = await db.execute(select(User).where(User.stripe_customer_id == str(cust_id)))
            user = res.scalar_one_or_none()
            if user is not None:
                user.plan_tier = "free"
                user.stripe_subscription_id = None

    db.add(StripeEvent(event_id=event_id, event_type=event_type))
    await db.commit()
    return WebhookResponse(received=True, duplicate=False)
