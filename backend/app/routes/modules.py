"""
Module data endpoints — fitness, habits, finance, study.

Routes are scoped by planet_id so the same module type could (later) be
attached to multiple planets, or moved between planets without orphaning data.
The planet is always validated to belong to the current session's user.
"""
from datetime import date

from fastapi import APIRouter, HTTPException

from ..auth import SessionDep
from ..db import _new_oid, db
from ..models import (
    ExerciseEntry, ExerciseEntryIn,
    Habit, HabitIn, HabitCheck, HabitCheckIn,
    Session, StudySession, StudySessionIn,
    Txn, TxnIn,
)

router = APIRouter(prefix="/api/planets/{planet_id}", tags=["modules"])


def _planet_or_403(planet_id: str, session: Session) -> dict:
    p = db.collection("planets").find_one(
        {"_id": planet_id, "user_id": session.user.id}
    )
    if not p:
        raise HTTPException(404, "Planet not found")
    return p


# ---------- Fitness ----------


@router.get("/exercise", response_model=list[ExerciseEntry])
def list_exercise(planet_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    docs = sorted(
        db.collection("exercises").find({"user_id": session.user.id, "planet_id": planet_id}),
        key=lambda d: d["on"], reverse=True,
    )
    return [ExerciseEntry.model_validate(d) for d in docs]


@router.post("/exercise", response_model=ExerciseEntry, status_code=201)
def add_exercise(planet_id: str, body: ExerciseEntryIn, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    on = body.on or date.today()
    doc = {
        "_id": _new_oid(), "user_id": session.user.id, "planet_id": planet_id,
        "kind": body.kind, "duration_min": body.duration_min,
        "intensity": body.intensity,
        "trimp": round(body.duration_min * body.intensity, 1),
        "on": on, "notes": body.notes,
    }
    db.collection("exercises").insert_one(doc)
    return ExerciseEntry.model_validate(doc)


@router.delete("/exercise/{entry_id}", status_code=204)
def del_exercise(planet_id: str, entry_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    db.collection("exercises").delete_one({
        "_id": entry_id, "user_id": session.user.id, "planet_id": planet_id,
    })


# ---------- Habits ----------


@router.get("/habits", response_model=list[Habit])
def list_habits(planet_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    return [
        Habit.model_validate(d)
        for d in db.collection("habits").find({
            "user_id": session.user.id, "planet_id": planet_id,
        })
    ]


@router.post("/habits", response_model=Habit, status_code=201)
def add_habit(planet_id: str, body: HabitIn, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    if session.tenant.plan == "free":
        count = db.collection("habits").count({
            "user_id": session.user.id, "planet_id": planet_id,
        })
        if count >= 3:
            raise HTTPException(
                402, "Free plan is capped at 3 habits per planet — upgrade to Pro.",
            )
    doc = {
        "_id": _new_oid(), "user_id": session.user.id, "planet_id": planet_id,
        "name": body.name, "cadence": body.cadence,
        "color": body.color, "icon": body.icon,
        "created_at": date.today(),
    }
    db.collection("habits").insert_one(doc)
    return Habit.model_validate(doc)


@router.delete("/habits/{habit_id}", status_code=204)
def del_habit(planet_id: str, habit_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    db.collection("habits").delete_one({
        "_id": habit_id, "user_id": session.user.id, "planet_id": planet_id,
    })
    for c in list(db.collection("habit_checks").find({"habit_id": habit_id})):
        db.collection("habit_checks").delete_one({"_id": c["_id"]})


@router.post("/habits/check", response_model=HabitCheck, status_code=201)
def check_habit(planet_id: str, body: HabitCheckIn, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    on = body.on or date.today()
    existing = db.collection("habit_checks").find_one({
        "user_id": session.user.id, "planet_id": planet_id,
        "habit_id": body.habit_id, "on": on,
    })
    if existing:
        db.collection("habit_checks").delete_one({"_id": existing["_id"]})
        return HabitCheck.model_validate(existing)
    doc = {
        "_id": _new_oid(), "user_id": session.user.id,
        "planet_id": planet_id, "habit_id": body.habit_id, "on": on,
    }
    db.collection("habit_checks").insert_one(doc)
    return HabitCheck.model_validate(doc)


@router.get("/habits/checks", response_model=list[HabitCheck])
def list_checks(planet_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    return [
        HabitCheck.model_validate(d)
        for d in db.collection("habit_checks").find({
            "user_id": session.user.id, "planet_id": planet_id,
        })
    ]


# ---------- Finance ----------


@router.get("/txns", response_model=list[Txn])
def list_txns(planet_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    docs = sorted(
        db.collection("transactions").find({
            "user_id": session.user.id, "planet_id": planet_id,
        }),
        key=lambda d: d["on"], reverse=True,
    )
    return [Txn.model_validate(d) for d in docs]


@router.post("/txns", response_model=Txn, status_code=201)
def add_txn(planet_id: str, body: TxnIn, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    doc = {
        "_id": _new_oid(), "user_id": session.user.id, "planet_id": planet_id,
        "kind": body.kind, "amount": body.amount, "category": body.category,
        "description": body.description, "on": body.on or date.today(),
    }
    db.collection("transactions").insert_one(doc)
    return Txn.model_validate(doc)


@router.delete("/txns/{txn_id}", status_code=204)
def del_txn(planet_id: str, txn_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    db.collection("transactions").delete_one({
        "_id": txn_id, "user_id": session.user.id, "planet_id": planet_id,
    })


# ---------- Study ----------


@router.get("/study", response_model=list[StudySession])
def list_study(planet_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    docs = sorted(
        db.collection("study_sessions").find({
            "user_id": session.user.id, "planet_id": planet_id,
        }),
        key=lambda d: d["on"], reverse=True,
    )
    return [StudySession.model_validate(d) for d in docs]


@router.post("/study", response_model=StudySession, status_code=201)
def add_study(planet_id: str, body: StudySessionIn, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    on = body.on or date.today()
    doc = {
        "_id": _new_oid(), "user_id": session.user.id, "planet_id": planet_id,
        "kind": body.kind, "subject": body.subject,
        "duration_min": body.duration_min, "focus": body.focus,
        "mastery_delta": round(body.focus * body.duration_min / 60.0, 2),
        "notes": body.notes, "on": on,
    }
    db.collection("study_sessions").insert_one(doc)
    return StudySession.model_validate(doc)


@router.delete("/study/{study_id}", status_code=204)
def del_study(planet_id: str, study_id: str, session: Session = SessionDep):
    _planet_or_403(planet_id, session)
    db.collection("study_sessions").delete_one({
        "_id": study_id, "user_id": session.user.id, "planet_id": planet_id,
    })
