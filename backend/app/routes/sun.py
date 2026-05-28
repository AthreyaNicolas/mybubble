"""Sun profile — identity + theme + AI preferences."""
from datetime import datetime

from fastapi import APIRouter, HTTPException

from ..auth import SessionDep
from ..db import db
from ..models import Session, SunProfile, SunProfileIn

router = APIRouter(prefix="/api/sun", tags=["sun"])


@router.get("", response_model=SunProfile)
def get_sun(session: Session = SessionDep) -> SunProfile:
    s = db.collection("sun_profiles").find_one({"user_id": session.user.id})
    if not s:
        raise HTTPException(404, "Sun profile not found")
    return SunProfile.model_validate(s)


@router.patch("", response_model=SunProfile)
def update_sun(patch: SunProfileIn, session: Session = SessionDep) -> SunProfile:
    s = db.collection("sun_profiles").find_one({"user_id": session.user.id})
    if not s:
        raise HTTPException(404, "Sun profile not found")
    updates = patch.model_dump(exclude_unset=True)
    if "theme" in updates and updates["theme"] is not None:
        # Merge over existing theme so single-field updates don't blow it away.
        merged = {**s.get("theme", {}), **updates["theme"]}
        updates["theme"] = merged
    updates["updated_at"] = datetime.utcnow()
    db.collection("sun_profiles").update_one(
        {"_id": s["_id"]}, {"$set": updates}
    )
    return SunProfile.model_validate({**s, **updates})
