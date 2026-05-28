"""
Cross-planet insights: composite Throughline + correlations between the
active fitness/habits/finance/study planets.
"""
from datetime import date, timedelta

from fastapi import APIRouter

from ..auth import SessionDep
from ..db import db
from ..models import (
    CorrelationCell,
    InsightsResponse,
    Session,
    TrendPoint,
)
from ..scoring import (
    daily_cashflow,
    daily_habit_rate,
    daily_study_load,
    daily_trimp,
    fitness_sub_score,
    finance_sub_score,
    habits_sub_score,
    pearson,
    rolling_savings_rate,
    study_sub_score,
    throughline,
)

router = APIRouter(prefix="/api/insights", tags=["insights"])


def _planets_by_type(user_id: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for p in db.collection("planets").find({"user_id": user_id}):
        out[p["module_type"]] = p["_id"]
    return out


@router.get("", response_model=InsightsResponse)
def insights(days: int = 60, session: Session = SessionDep) -> InsightsResponse:
    days = max(14, min(180, days))
    today = date.today()
    start = today - timedelta(days=days - 1)
    pmap = _planets_by_type(session.user.id)

    # Pull module data scoped to its planet
    ex = list(db.collection("exercises").find({
        "user_id": session.user.id, "planet_id": pmap.get("fitness"),
    })) if "fitness" in pmap else []
    habits = list(db.collection("habits").find({
        "user_id": session.user.id, "planet_id": pmap.get("habits"),
    })) if "habits" in pmap else []
    checks = list(db.collection("habit_checks").find({
        "user_id": session.user.id, "planet_id": pmap.get("habits"),
    })) if "habits" in pmap else []
    txns = list(db.collection("transactions").find({
        "user_id": session.user.id, "planet_id": pmap.get("finance"),
    })) if "finance" in pmap else []
    study = list(db.collection("study_sessions").find({
        "user_id": session.user.id, "planet_id": pmap.get("study"),
    })) if "study" in pmap else []

    trimp_d = daily_trimp(ex, start, today)
    rate_d = daily_habit_rate(habits, checks, start, today)
    inc, exp = daily_cashflow(txns, start, today)
    savings = rolling_savings_rate(inc, exp)
    study_d = daily_study_load(study, start, today)

    ex_s, acwr = fitness_sub_score(trimp_d)
    hb_s, mom = habits_sub_score(rate_d)
    fn_s, save_rate = finance_sub_score(savings)
    st_s, retention = study_sub_score(study_d)

    composite = throughline([ex_s, hb_s, fn_s, st_s])

    days_sorted = sorted(trimp_d.keys())
    trend: list[TrendPoint] = []
    for d in days_sorted:
        es, _ = fitness_sub_score({k: v for k, v in trimp_d.items() if k <= d})
        hs, _ = habits_sub_score({k: v for k, v in rate_d.items() if k <= d})
        fs, _ = finance_sub_score({k: v for k, v in savings.items() if k <= d})
        trend.append(TrendPoint(
            on=d, exercise_load=round(es, 2),
            habit_momentum=round(hs, 2), savings_rate=round(fs, 2),
            throughline=round(throughline([es, hs, fs, st_s]), 2),
        ))

    xs_ex = [trimp_d[d] for d in days_sorted]
    xs_hb = [rate_d.get(d, 0.0) for d in days_sorted]
    xs_fn = [savings.get(d, 0.0) for d in days_sorted]

    corr = [
        CorrelationCell(a="fitness", b="habits",
                        r=pearson(xs_ex, xs_hb), n=len(xs_ex)),
        CorrelationCell(a="fitness", b="finance",
                        r=pearson(xs_ex, xs_fn), n=len(xs_ex)),
        CorrelationCell(a="habits", b="finance",
                        r=pearson(xs_hb, xs_fn), n=len(xs_ex)),
    ]

    weakest = min(("fitness", ex_s), ("habits", hb_s),
                  ("finance", fn_s), ("study", st_s), key=lambda x: x[1])
    top = max(corr, key=lambda c: abs(c.r))
    if abs(top.r) >= 0.4 and top.n >= 14:
        direction = "tracks closely with" if top.r > 0 else "moves opposite to"
        headline = (f"Your {top.a} {direction} your {top.b} (r = {top.r:+.2f}). "
                    "Real signal, not coincidence.")
    elif weakest[1] < 35:
        headline = (f"The {weakest[0]} planet is being neglected "
                    f"({weakest[1]:.0f}/100). Small wins compound fastest there.")
    else:
        headline = f"All planets balanced (Throughline {composite:.0f}/100)."

    return InsightsResponse(
        trend=trend, correlations=corr, headline=headline,
        throughline_score=composite, acwr=acwr,
        sub_scores={
            "fitness": round(ex_s, 2),
            "habits": round(hb_s, 2),
            "finance": round(fn_s, 2),
            "study": round(st_s, 2),
            "habit_momentum": mom,
            "savings_rate": save_rate,
            "retention": retention,
        },
    )
