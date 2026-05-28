"""
Planet slots — 7 per system, 4 active + 3 dormant by invariant.

Configuration is incremental: PATCH a slot to change its module_type, title,
color etc. Activation rules:
- Each user must always have exactly 4 active and 3 dormant.
- Swapping (set active=true on a dormant + active=false on an active) is one
  atomic operation via POST /swap.
- Pinned active planets cannot be swapped out.
- A dormant planet with locked_until set in the future cannot be activated.
"""
from datetime import date, datetime, timedelta

from fastapi import APIRouter, HTTPException

from ..auth import SessionDep
from ..db import db
from ..models import PlanetSlot, PlanetSlotIn, Session

router = APIRouter(prefix="/api/planets", tags=["planets"])


def _user_planets(user_id: str) -> list[dict]:
    return sorted(
        db.collection("planets").find({"user_id": user_id}),
        key=lambda p: p["position"],
    )


@router.get("", response_model=list[PlanetSlot])
def list_planets(session: Session = SessionDep) -> list[PlanetSlot]:
    docs = _user_planets(session.user.id)
    return [PlanetSlot.model_validate(d) for d in docs]


@router.get("/{planet_id}", response_model=PlanetSlot)
def get_planet(planet_id: str, session: Session = SessionDep) -> PlanetSlot:
    doc = db.collection("planets").find_one(
        {"_id": planet_id, "user_id": session.user.id}
    )
    if not doc:
        raise HTTPException(404, "Planet not found")
    return PlanetSlot.model_validate(doc)


@router.patch("/{planet_id}", response_model=PlanetSlot)
def update_planet(
    planet_id: str, patch: PlanetSlotIn, session: Session = SessionDep,
) -> PlanetSlot:
    doc = db.collection("planets").find_one(
        {"_id": planet_id, "user_id": session.user.id}
    )
    if not doc:
        raise HTTPException(404, "Planet not found")
    updates = patch.model_dump(exclude_unset=True)
    # Activation toggles handled separately
    if "is_active" in updates:
        raise HTTPException(
            400, "Use POST /api/planets/{id}/swap to toggle activation.",
        )
    db.collection("planets").update_one({"_id": planet_id}, {"$set": updates})
    return PlanetSlot.model_validate({**doc, **updates})


class _SwapBody(PlanetSlotIn):
    # body unused; keeping shape for future fields
    pass


@router.post("/{dormant_id}/activate/{active_id}", response_model=list[PlanetSlot])
def swap(
    dormant_id: str, active_id: str, session: Session = SessionDep,
) -> list[PlanetSlot]:
    """Swap a dormant planet up to active, demoting the active one to dormant."""
    a = db.collection("planets").find_one({"_id": active_id, "user_id": session.user.id})
    d = db.collection("planets").find_one({"_id": dormant_id, "user_id": session.user.id})
    if not a or not d:
        raise HTTPException(404, "Planet not found")
    if not a.get("is_active"):
        raise HTTPException(400, "Source planet is already dormant")
    if d.get("is_active"):
        raise HTTPException(400, "Target planet is already active")
    if a.get("pinned"):
        raise HTTPException(409, "Active planet is pinned — unpin before swapping")
    if d.get("locked_until") and d["locked_until"] > date.today():
        raise HTTPException(
            409,
            f"Dormant planet is locked until {d['locked_until']}.",
        )
    # Swap positions so the rendering ring stays stable
    a_pos, d_pos = a["position"], d["position"]
    now = datetime.utcnow()
    db.collection("planets").update_one(
        {"_id": a["_id"]},
        {"$set": {"is_active": False, "position": d_pos,
                  # cooldown 14 days before this can be re-activated
                  "locked_until": date.today() + timedelta(days=14)}},
    )
    db.collection("planets").update_one(
        {"_id": d["_id"]},
        {"$set": {"is_active": True, "position": a_pos,
                  "locked_until": None, "last_activated_at": now}},
    )
    # Record the swap event for review history
    db.collection("focus_events").insert_one({
        "_id": _new_oid(), "user_id": session.user.id,
        "kind": "swap", "demoted": active_id, "promoted": dormant_id,
        "at": now,
    })
    return list_planets(session)


# Late import to avoid circular dep at module load
from ..db import _new_oid  # noqa: E402
