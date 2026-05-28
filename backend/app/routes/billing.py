"""Mock Stripe-style billing — unchanged structure."""
from datetime import date, timedelta

from fastapi import APIRouter, HTTPException

from ..auth import SessionDep
from ..db import _new_oid, db
from ..models import CheckoutIn, Session, Subscription

router = APIRouter(prefix="/api/billing", tags=["billing"])


PLANS = {
    "free": {
        "name": "Free",
        "price_monthly": 0,
        "tagline": "A private system. The whole metaphor, gently.",
        "perks": [
            "Sun + 7 planets",
            "3 habits per planet",
            "1 active invite code",
            "30-day history",
        ],
    },
    "pro": {
        "name": "Pro",
        "price_monthly": 9,
        "tagline": "For the optimiser. Unlock the full review engine.",
        "perks": [
            "Unlimited habits & study sessions",
            "Full history & exports",
            "AI review with swap suggestions",
            "Multiple invite codes, fine-grained scopes",
            "Theme customisation unlocked",
        ],
    },
    "studio": {
        "name": "Studio",
        "price_monthly": 29,
        "tagline": "For couples and teams sharing a single planet.",
        "perks": [
            "Everything in Pro",
            "Shared planets",
            "Per-member roll-ups",
            "Priority support",
        ],
    },
}


@router.get("/plans")
def list_plans():
    return PLANS


@router.get("/subscription", response_model=Subscription)
def get_subscription(session: Session = SessionDep):
    sub = db.collection("subscriptions").find_one({"tenant_id": session.tenant.id})
    if not sub:
        return Subscription(
            tenant_id=session.tenant.id, plan="free",
            status="active", renews_on=None,
        )
    return Subscription(
        tenant_id=sub["tenant_id"], plan=sub["plan"],
        status=sub["status"], renews_on=sub.get("renews_on"),
    )


@router.post("/checkout", response_model=Subscription)
def checkout(body: CheckoutIn, session: Session = SessionDep):
    if body.plan not in PLANS:
        raise HTTPException(400, "Unknown plan")
    db.collection("tenants").update_one(
        {"_id": session.tenant.id}, {"$set": {"plan": body.plan}},
    )
    renews = None if body.plan == "free" else date.today() + timedelta(days=30)
    sub = db.collection("subscriptions").find_one({"tenant_id": session.tenant.id})
    if sub:
        db.collection("subscriptions").update_one(
            {"_id": sub["_id"]},
            {"$set": {"plan": body.plan, "status": "active", "renews_on": renews}},
        )
    else:
        db.collection("subscriptions").insert_one({
            "_id": _new_oid(), "tenant_id": session.tenant.id,
            "plan": body.plan, "status": "active", "renews_on": renews,
        })
    return Subscription(
        tenant_id=session.tenant.id, plan=body.plan,
        status="active", renews_on=renews,
    )
