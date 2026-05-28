"""
Invite codes — the only way one user accesses another's solar system.

Real-world implementation would store only a hash of the code and require
constant-time comparison. We keep plaintext here for the mock so the user can
copy/paste — clearly documented.
"""
from __future__ import annotations

import secrets
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException

from ..auth import SessionDep
from ..db import _new_oid, db
from ..models import (
    AccessGrant,
    Invitation,
    InvitationIn,
    InvitationRedemption,
    RedeemIn,
    Session,
)

router = APIRouter(prefix="/api/invites", tags=["invites"])


def _gen_code() -> str:
    # 12-char code in two-block format like AB3K-7XQ9-LM2P; secret-quality entropy.
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I
    raw = "".join(secrets.choice(alphabet) for _ in range(12))
    return f"{raw[0:4]}-{raw[4:8]}-{raw[8:12]}"


@router.get("", response_model=list[Invitation])
def list_invites(session: Session = SessionDep):
    docs = sorted(
        db.collection("invitations").find({"owner_user_id": session.user.id}),
        key=lambda d: d["created_at"], reverse=True,
    )
    return [Invitation.model_validate(d) for d in docs]


@router.post("", response_model=Invitation, status_code=201)
def create_invite(body: InvitationIn, session: Session = SessionDep) -> Invitation:
    # Validate scope_planet_ids belong to the owner
    if body.scope_type == "selected_planets":
        if not body.scope_planet_ids:
            raise HTTPException(400, "scope_planet_ids required for selected_planets")
        owned = {
            p["_id"] for p in db.collection("planets").find({"user_id": session.user.id})
        }
        bad = [p for p in body.scope_planet_ids if p not in owned]
        if bad:
            raise HTTPException(400, "One or more planets are not yours")

    code = _gen_code()
    expires_at = (
        datetime.utcnow() + timedelta(days=body.expires_in_days)
        if body.expires_in_days else None
    )
    doc = {
        "_id": _new_oid(),
        "code": code,
        "owner_user_id": session.user.id,
        "scope_type": body.scope_type,
        "scope_planet_ids": body.scope_planet_ids or [],
        "access_level": body.access_level,
        "expires_at": expires_at,
        "max_redemptions": body.max_redemptions,
        "redemption_count": 0,
        "requires_owner_approval": body.requires_owner_approval,
        "revoked_at": None,
        "created_at": datetime.utcnow(),
        "note": body.note,
    }
    db.collection("invitations").insert_one(doc)
    return Invitation.model_validate(doc)


@router.delete("/{invite_id}", status_code=204)
def revoke(invite_id: str, session: Session = SessionDep):
    inv = db.collection("invitations").find_one(
        {"_id": invite_id, "owner_user_id": session.user.id},
    )
    if not inv:
        raise HTTPException(404, "Invite not found")
    db.collection("invitations").update_one(
        {"_id": invite_id}, {"$set": {"revoked_at": datetime.utcnow()}},
    )
    # Revoke any grants tied to this invite
    for g in list(db.collection("access_grants").find({"invitation_id": invite_id})):
        db.collection("access_grants").update_one(
            {"_id": g["_id"]}, {"$set": {"revoked_at": datetime.utcnow()}},
        )


@router.post("/redeem", response_model=AccessGrant)
def redeem(body: RedeemIn, session: Session = SessionDep) -> AccessGrant:
    inv = db.collection("invitations").find_one({"code": body.code.strip().upper()})
    if not inv:
        raise HTTPException(404, "Invalid code")
    if inv.get("revoked_at"):
        raise HTTPException(410, "This invite has been revoked.")
    if inv.get("expires_at") and inv["expires_at"] < datetime.utcnow():
        raise HTTPException(410, "This invite has expired.")
    if inv["redemption_count"] >= inv["max_redemptions"]:
        raise HTTPException(409, "This invite has already been fully used.")
    if inv["owner_user_id"] == session.user.id:
        raise HTTPException(400, "You can't redeem your own invite.")

    # Create redemption + grant
    now = datetime.utcnow()
    redemption_status = (
        "pending" if inv["requires_owner_approval"] else "active"
    )
    db.collection("invitation_redemptions").insert_one({
        "_id": _new_oid(),
        "invitation_id": inv["_id"],
        "redeemed_by_user_id": session.user.id,
        "redeemed_at": now,
        "status": redemption_status,
    })
    db.collection("invitations").update_one(
        {"_id": inv["_id"]},
        {"$set": {"redemption_count": inv["redemption_count"] + 1}},
    )
    grant = {
        "_id": _new_oid(),
        "owner_user_id": inv["owner_user_id"],
        "grantee_user_id": session.user.id,
        "scope_type": inv["scope_type"],
        "scope_planet_ids": inv["scope_planet_ids"],
        "access_level": inv["access_level"],
        "starts_at": now,
        "ends_at": inv.get("expires_at"),
        "revoked_at": None,
        "invitation_id": inv["_id"],
    }
    db.collection("access_grants").insert_one(grant)

    # Notify the owner
    db.collection("notifications").insert_one({
        "_id": _new_oid(), "user_id": inv["owner_user_id"],
        "kind": "invite_redeemed",
        "text": f"{session.user.name} redeemed your invite ({inv['access_level']}).",
        "link": "/access",
        "created_at": now, "read_at": None,
    })
    return AccessGrant.model_validate(grant)


@router.get("/granted-to-me", response_model=list[AccessGrant])
def grants_for_me(session: Session = SessionDep):
    docs = db.collection("access_grants").find({"grantee_user_id": session.user.id})
    out = []
    for g in docs:
        if g.get("revoked_at"):
            continue
        if g.get("ends_at") and g["ends_at"] < datetime.utcnow():
            continue
        out.append(AccessGrant.model_validate(g))
    return out


@router.get("/granted-by-me", response_model=list[AccessGrant])
def grants_by_me(session: Session = SessionDep):
    return [
        AccessGrant.model_validate(g)
        for g in db.collection("access_grants").find({"owner_user_id": session.user.id})
    ]


@router.delete("/grants/{grant_id}", status_code=204)
def revoke_grant(grant_id: str, session: Session = SessionDep):
    g = db.collection("access_grants").find_one(
        {"_id": grant_id, "owner_user_id": session.user.id}
    )
    if not g:
        raise HTTPException(404, "Grant not found")
    db.collection("access_grants").update_one(
        {"_id": grant_id}, {"$set": {"revoked_at": datetime.utcnow()}},
    )
