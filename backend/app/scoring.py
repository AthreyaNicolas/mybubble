"""
Scoring & analytics for MyBubble planet modules.

Per-module sub-scores
---------------------
Fitness  — TRIMP, ACWR (acute:chronic workload ratio), gaussian @ 1.0
Habits   — EWMA(α=0.25) of completion rate + log-saturated streak
Finance  — 14d rolling savings rate → 50 + 50·tanh(2·rate)
Study    — mastery curve: cumulative (focus × duration), forgetting decay
           via Ebbinghaus-inspired e^(-t/τ) where τ scales with prior reps

Focus scoring (drives review prompts)
-------------------------------------
For each active planet, compute:
    score    = sub-score 0-100
    momentum = (avg of last 7 days - avg of prior 7 days) / max(1, recent_volume)
The Review engine swaps an active planet with a dormant one only if:
    active_score < 35   OR
    momentum < -0.25   AND   no activity in last 5 days

Pearson r for cross-planet correlation lens remains unchanged.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import date, timedelta
from statistics import mean
from typing import Iterable


def _ewma(values: list[float], alpha: float) -> float:
    if not values:
        return 0.0
    s = values[0]
    for v in values[1:]:
        s = alpha * v + (1 - alpha) * s
    return s


def _daily(start: date, end: date) -> list[date]:
    n = (end - start).days
    return [start + timedelta(days=i) for i in range(n + 1)]


# ---------- Fitness ----------


def daily_trimp(entries: list[dict], start: date, end: date) -> dict[date, float]:
    out = {d: 0.0 for d in _daily(start, end)}
    for e in entries:
        d = e["on"]
        if start <= d <= end:
            out[d] = out.get(d, 0.0) + float(e.get("trimp", 0.0))
    return out


def fitness_sub_score(trimp_by_day: dict[date, float]) -> tuple[float, float]:
    if not trimp_by_day:
        return 0.0, 0.0
    days = sorted(trimp_by_day.keys())
    values = [trimp_by_day[d] for d in days]
    last7 = values[-7:] if len(values) >= 7 else values
    last28 = values[-28:] if len(values) >= 28 else values
    acute = _ewma(last7, alpha=2 / 8)
    chronic = _ewma(last28, alpha=2 / 29)
    acwr = (acute / chronic) if chronic > 0 else 0.0
    if acwr == 0:
        return 0.0, 0.0
    gaussian = math.exp(-((acwr - 1.0) ** 2) / (2 * 0.35**2))
    volume = min(1.0, chronic / 200.0)
    score = max(0.0, min(100.0, 100.0 * (0.55 * gaussian + 0.45 * volume)))
    return score, round(acwr, 2)


# ---------- Habits ----------


def daily_habit_rate(
    habits: list[dict], checks: list[dict], start: date, end: date
) -> dict[date, float]:
    out = {d: 0.0 for d in _daily(start, end)}
    checks_by_day: dict[date, set[str]] = defaultdict(set)
    for c in checks:
        checks_by_day[c["on"]].add(c["habit_id"])
    for d in out:
        scheduled = [h for h in habits if _scheduled(h, d)]
        if not scheduled:
            continue
        done = sum(1 for h in scheduled if h["_id"] in checks_by_day[d])
        out[d] = done / len(scheduled)
    return out


def _scheduled(habit: dict, d: date) -> bool:
    c = habit.get("cadence", "daily")
    if c == "daily":
        return True
    if c == "weekdays":
        return d.weekday() < 5
    if c == "weekly":
        created = habit.get("created_at")
        return created is not None and d.weekday() == created.weekday()
    return False


def habits_sub_score(rate_by_day: dict[date, float]) -> tuple[float, float]:
    if not rate_by_day:
        return 0.0, 0.0
    days = sorted(rate_by_day.keys())
    series = [rate_by_day[d] for d in days]
    momentum = _ewma(series, alpha=0.25)
    streak = 0
    for v in reversed(series):
        if v >= 0.5:
            streak += 1
        else:
            break
    bonus = math.log1p(streak) / math.log1p(30)
    score = 100.0 * min(1.0, 0.75 * momentum + 0.25 * bonus)
    return round(score, 2), round(momentum, 3)


# ---------- Finance ----------


def daily_cashflow(txns: list[dict], start: date, end: date):
    income = {d: 0.0 for d in _daily(start, end)}
    expense = dict(income)
    for t in txns:
        d = t["on"]
        if start <= d <= end:
            if t["kind"] == "income":
                income[d] += float(t["amount"])
            else:
                expense[d] += float(t["amount"])
    return income, expense


def rolling_savings_rate(income, expense, window: int = 14) -> dict[date, float]:
    days = sorted(income.keys())
    out: dict[date, float] = {}
    inc_vals = [income[d] for d in days]
    exp_vals = [expense[d] for d in days]
    for i, d in enumerate(days):
        lo = max(0, i - window + 1)
        win_inc = sum(inc_vals[lo : i + 1])
        win_exp = sum(exp_vals[lo : i + 1])
        out[d] = 0.0 if win_inc <= 0 else (win_inc - win_exp) / win_inc
    return out


def finance_sub_score(saving: dict[date, float]) -> tuple[float, float]:
    if not saving:
        return 0.0, 0.0
    days = sorted(saving.keys())
    recent = saving[days[-1]]
    s = 50.0 + 50.0 * math.tanh(2.0 * recent)
    return round(max(0.0, min(100.0, s)), 2), round(recent, 3)


def expense_entropy(txns: Iterable[dict]) -> float:
    totals: dict[str, float] = defaultdict(float)
    for t in txns:
        if t.get("kind") == "expense":
            totals[t["category"]] += float(t["amount"])
    s = sum(totals.values())
    if s <= 0:
        return 0.0
    h = 0.0
    for v in totals.values():
        p = v / s
        if p > 0:
            h -= p * math.log2(p)
    return round(h, 3)


# ---------- Study ----------


def daily_study_load(entries: list[dict], start: date, end: date) -> dict[date, float]:
    """Per-day focus-weighted study minutes."""
    out = {d: 0.0 for d in _daily(start, end)}
    for s in entries:
        d = s["on"]
        if start <= d <= end:
            out[d] = out.get(d, 0.0) + float(s.get("mastery_delta", 0.0))
    return out


def study_sub_score(load_by_day: dict[date, float]) -> tuple[float, float]:
    """
    Score blends:
      - cumulative mastery this week, normalised to a 12-hour target
      - retention factor — penalises long gaps (forgetting curve)
    """
    if not load_by_day:
        return 0.0, 0.0
    days = sorted(load_by_day.keys())
    series = [load_by_day[d] for d in days]
    week = sum(series[-7:]) if len(series) >= 7 else sum(series)
    week_score = min(1.0, week / 12.0)  # 12 weighted hours/week = full bar

    # Forgetting curve: τ proportional to recent activity, base 5 days
    last_nonzero = next((i for i, v in enumerate(reversed(series)) if v > 0), len(series))
    days_since = last_nonzero
    tau = 5.0 + 0.5 * (week ** 0.5)
    retention = math.exp(-days_since / tau)

    score = 100.0 * (0.75 * week_score + 0.25 * retention)
    return round(min(100.0, max(0.0, score)), 2), round(retention, 3)


# ---------- Composite + focus scoring per planet ----------


def throughline(scores: list[float]) -> float:
    """Weighted geometric-mean composite over arbitrary sub-scores."""
    if not scores:
        return 0.0
    eps = 1.0
    w = 1.0 / len(scores)
    prod = 1.0
    for s in scores:
        prod *= (s + eps) ** w
    return round(min(100.0, prod), 2)


def focus_score(
    series_by_day: dict[date, float], sub_score: float
) -> tuple[float, float, date | None, str]:
    """Return (score, momentum -1..+1, last_active, rationale)."""
    if not series_by_day:
        return sub_score, 0.0, None, "No activity recorded."
    days = sorted(series_by_day.keys())
    values = [series_by_day[d] for d in days]
    last7 = values[-7:]
    prev7 = values[-14:-7] if len(values) >= 14 else [0.0]
    recent = mean(last7) if last7 else 0.0
    prior = mean(prev7) if prev7 else 0.0
    base = max(recent, 1e-3)
    momentum = (recent - prior) / base
    momentum = max(-1.0, min(1.0, momentum))
    last_active = next((d for d in reversed(days) if series_by_day[d] > 0), None)
    if momentum > 0.15:
        rat = f"Trending up — recent average {recent:.1f} vs prior {prior:.1f}."
    elif momentum < -0.15:
        rat = f"Cooling off — recent {recent:.1f} below prior {prior:.1f}."
    else:
        rat = f"Steady — recent {recent:.1f}."
    return sub_score, round(momentum, 3), last_active, rat


# ---------- Correlation ----------


def pearson(xs: list[float], ys: list[float]) -> float:
    n = len(xs)
    if n < 3 or n != len(ys):
        return 0.0
    mx = mean(xs)
    my = mean(ys)
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    dx = math.sqrt(sum((x - mx) ** 2 for x in xs))
    dy = math.sqrt(sum((y - my) ** 2 for y in ys))
    if dx == 0 or dy == 0:
        return 0.0
    return round(num / (dx * dy), 3)
