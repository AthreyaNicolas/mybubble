from datetime import datetime

from fastapi import APIRouter, HTTPException

from ..auth import SessionDep
from ..db import db
from ..models import Notification, Session

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("", response_model=list[Notification])
def list_notes(session: Session = SessionDep):
    docs = sorted(
        db.collection("notifications").find({"user_id": session.user.id}),
        key=lambda d: d["created_at"], reverse=True,
    )
    return [Notification.model_validate(d) for d in docs]


@router.post("/{note_id}/read", status_code=204)
def mark_read(note_id: str, session: Session = SessionDep):
    n = db.collection("notifications").find_one(
        {"_id": note_id, "user_id": session.user.id}
    )
    if not n:
        raise HTTPException(404, "Notification not found")
    db.collection("notifications").update_one(
        {"_id": note_id}, {"$set": {"read_at": datetime.utcnow()}},
    )
