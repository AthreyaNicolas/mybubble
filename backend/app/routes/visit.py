"""
Visitor mode — the owner's perspective for a guest.

The visitor must have an active access_grant from the owner. The endpoint
returns a *filtered* projection of the owner's system: sun_profile (always,
because visiting means at least seeing the entry point), and only the
planets allowed by the grant's scope.
"""
from datetime import datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..auth import SessionDep
from ..db import db
from ..models import PlanetSlot, Session, SunProfile


router = APIRouter(prefix="/api/visit", tags=["visit"])


class VisitView(BaseModel):
    owner_name: str
    owner_avatar: str
    access_level: str
    scope_type: str
    expires_at: datetime | None
    sun: SunProfile
    planets: list[PlanetSlot]
    grant_id: str


def _active_grant(grantee_id: str, owner_id: str) -> dict | None:
    now = datetime.utcnow()
    for g in db.collection("access_grants").find({
        "owner_user_id": owner_id, "grantee_user_id": grantee_id,
    }):
        if g.get("revoked_at"):
            continue
        if g.get("ends_at") and g["ends_at"] < now:
            continue
        return g
    return None


@router.get("/{owner_id}", response_model=VisitView)
def visit(owner_id: str, session: Session = SessionDep) -> VisitView:
    if owner_id == session.user.id:
        raise HTTPException(400, "You are not visiting yourself.")
    grant = _active_grant(session.user.id, owner_id)
    if not grant:
        raise HTTPException(403, "You have no active access to this system.")

    owner = db.collection("users").find_one({"_id": owner_id})
    if not owner:
        raise HTTPException(404, "Owner not found.")
    sun_doc = db.collection("sun_profiles").find_one({"user_id": owner_id})
    if not sun_doc:
        raise HTTPException(404, "Sun not found.")

    all_planets = sorted(
        db.collection("planets").find({"user_id": owner_id}),
        key=lambda p: p["position"],
    )

    # Apply scope filter
    scope = grant["scope_type"]
    if scope == "system" or grant["access_level"] == "view_full_system":
        visible = all_planets
    elif scope == "selected_planets":
        allowed = set(grant["scope_planet_ids"])
        visible = [p for p in all_planets if p["_id"] in allowed]
    elif grant["access_level"] == "view_sun_only":
        visible = []
    else:
        visible = []

    return VisitView(
        owner_name=owner["name"],
        owner_avatar=owner["avatar"],
        access_level=grant["access_level"],
        scope_type=grant["scope_type"],
        expires_at=grant.get("ends_at"),
        sun=SunProfile.model_validate(sun_doc),
        planets=[PlanetSlot.model_validate(p) for p in visible],
        grant_id=grant["_id"],
    )
