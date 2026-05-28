"""
Review engine — computes focus scores per active planet and produces
suggestions for swaps/activations. AI is rule-based and explainable: each
suggestion includes a plain-language rationale.
"""
from datetime import date, timedelta

from fastapi import APIRouter

from ..auth import SessionDep
from ..db import db
from ..models import FocusScore, ReviewResponse, ReviewSuggestion, Session
from ..scoring import (
    daily_cashflow,
    daily_habit_rate,
    daily_study_load,
    daily_trimp,
    fitness_sub_score,
    finance_sub_score,
    focus_score,
    habits_sub_score,
    rolling_savings_rate,
    study_sub_score,
)

router = APIRouter(prefix="/api/review", tags=["review"])


def _series_for(planet: dict, user_id: str, start: date, end: date):
    """Return (series_by_day, sub_score) tuple for this planet's module."""
    mt = planet["module_type"]
    if mt == "fitness":
        docs = list(db.collection("exercises").find({
            "user_id": user_id, "planet_id": planet["_id"],
        }))
        series = daily_trimp(docs, start, end)
        score, _ = fitness_sub_score(series)
        return series, score
    if mt == "habits":
        habits = list(db.collection("habits").find({
            "user_id": user_id, "planet_id": planet["_id"],
        }))
        checks = list(db.collection("habit_checks").find({
            "user_id": user_id, "planet_id": planet["_id"],
        }))
        series = daily_habit_rate(habits, checks, start, end)
        score, _ = habits_sub_score(series)
        return series, score
    if mt == "finance":
        txns = list(db.collection("transactions").find({
            "user_id": user_id, "planet_id": planet["_id"],
        }))
        inc, exp = daily_cashflow(txns, start, end)
        series = rolling_savings_rate(inc, exp)
        score, _ = finance_sub_score(series)
        return series, score
    if mt == "study":
        docs = list(db.collection("study_sessions").find({
            "user_id": user_id, "planet_id": planet["_id"],
        }))
        series = daily_study_load(docs, start, end)
        score, _ = study_sub_score(series)
        return series, score
    # Custom / reserve / etc — no scoring yet
    return {}, 0.0


@router.get("", response_model=ReviewResponse)
def review(session: Session = SessionDep) -> ReviewResponse:
    today = date.today()
    start = today - timedelta(days=27)
    planets = list(db.collection("planets").find({"user_id": session.user.id}))
    actives = [p for p in planets if p["is_active"]]
    dormants = [p for p in planets if not p["is_active"]]

    scores: list[FocusScore] = []
    for p in actives:
        series, sub = _series_for(p, session.user.id, start, today)
        s, mom, last, rat = focus_score(series, sub)
        scores.append(FocusScore(
            planet_id=p["_id"], score=round(s, 2), momentum=mom,
            last_active=last, rationale=rat,
        ))

    suggestions: list[ReviewSuggestion] = []
    # Identify weakest active planet
    if scores:
        weakest = min(scores, key=lambda x: x.score)
        if weakest.score < 35 or (weakest.momentum < -0.25 and weakest.score < 55):
            # Suggest swap with a dormant planet (the one with highest potential)
            target = next(
                (p for p in dormants
                 if not (p.get("locked_until") and p["locked_until"] > today)),
                None,
            )
            if target:
                wp = next(p for p in actives if p["_id"] == weakest.planet_id)
                suggestions.append(ReviewSuggestion(
                    kind="swap",
                    planet_id=weakest.planet_id,
                    other_planet_id=target["_id"],
                    reason=(
                        f"'{wp['title']}' is stalling (score {weakest.score:.0f}, "
                        f"momentum {weakest.momentum:+.2f}). Consider rotating "
                        f"'{target['title']}' into the active set."
                    ),
                ))
        else:
            best = max(scores, key=lambda x: x.score)
            best_p = next(p for p in actives if p["_id"] == best.planet_id)
            suggestions.append(ReviewSuggestion(
                kind="pin", planet_id=best.planet_id,
                reason=(
                    f"'{best_p['title']}' is your strongest line "
                    f"({best.score:.0f}/100). Pin it to protect the streak."
                ),
            ))

    if not actives:
        headline = "No active planets — activate four to start your system."
    elif not suggestions:
        headline = "All four pillars look healthy. Steady is a strategy."
    else:
        headline = suggestions[0].reason

    return ReviewResponse(scores=scores, suggestions=suggestions, headline=headline)
