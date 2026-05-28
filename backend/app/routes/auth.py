from fastapi import APIRouter
from pydantic import BaseModel

from ..auth import SessionDep, login
from ..db import db
from ..models import Session

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginIn(BaseModel):
    email: str


@router.post("/login", response_model=Session)
def login_endpoint(body: LoginIn):
    return login(body.email)


@router.get("/me", response_model=Session)
def me(session: Session = SessionDep):
    return session


@router.get("/demo-users")
def demo_users():
    """Public list of seeded users so the login screen can offer one-click sign-in."""
    users = db.collection("users").find()
    tenants = {t["_id"]: t for t in db.collection("tenants").find()}
    out = []
    for u in users:
        t = tenants.get(u["tenant_id"], {})
        out.append({
            "email": u["email"], "name": u["name"], "avatar": u["avatar"],
            "tenant_name": t.get("name", ""), "plan": t.get("plan", "free"),
        })
    return out
