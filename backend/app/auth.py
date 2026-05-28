"""
Mock Auth0-style sessions. Tokens are opaque `mock_<user_id>` strings.
Real swap: replace `current_session` with an Auth0 JWT verifier.
"""
from __future__ import annotations

from fastapi import Depends, Header, HTTPException

from .db import db
from .models import Session, Tenant, User


def login(email: str) -> Session:
    u = db.collection("users").find_one({"email": email.lower()})
    if not u:
        raise HTTPException(401, "Unknown user")
    t = db.collection("tenants").find_one({"_id": u["tenant_id"]})
    if not t:
        raise HTTPException(500, "Orphaned user")
    return Session(
        token=f"mock_{u['_id']}",
        user=User.model_validate(u),
        tenant=Tenant.model_validate(t),
    )


def current_session(
    authorization: str | None = Header(default=None),
) -> Session:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Missing bearer token")
    token = authorization.split(" ", 1)[1].strip()
    if not token.startswith("mock_"):
        raise HTTPException(401, "Bad token")
    uid = token[5:]
    u = db.collection("users").find_one({"_id": uid})
    if not u:
        raise HTTPException(401, "Token user not found")
    t = db.collection("tenants").find_one({"_id": u["tenant_id"]})
    if not t:
        raise HTTPException(401, "Tenant gone")
    return Session(token=token, user=User.model_validate(u), tenant=Tenant.model_validate(t))


SessionDep = Depends(current_session)
