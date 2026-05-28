"""
Seed: tenants, users, *per-user solar systems* (sun + 7 planets), plus 90 days
of module data attached to the right planets.
"""
from __future__ import annotations

import math
import random
from datetime import date, datetime, timedelta

from .db import _new_oid, db


# Default planet templates — used for both seeded users and new sign-ups.
DEFAULT_ACTIVE_PLANETS = [
    {"module_type": "fitness",  "title": "Body",      "color": "#22d3ee", "icon": "dumbbell"},
    {"module_type": "habits",   "title": "Rituals",   "color": "#a78bfa", "icon": "sparkles"},
    {"module_type": "finance",  "title": "Capital",   "color": "#fbbf24", "icon": "coins"},
    {"module_type": "study",    "title": "Learning",  "color": "#34d399", "icon": "book-open"},
]
DEFAULT_DORMANT_PLANETS = [
    {"module_type": "relationships", "title": "Bonds",    "color": "#f472b6", "icon": "heart"},
    {"module_type": "creative",      "title": "Studio",   "color": "#f97316", "icon": "palette"},
    {"module_type": "reserve",       "title": "Reserved", "color": "#94a3b8", "icon": "moon"},
]


def _default_theme() -> dict:
    return {
        "hue": 280, "glow": 60, "material": "plasma",
        "background": "nebula", "font_mood": "editorial",
    }


def _create_solar_system(user_id: str, display_name: str, theme_hue: int = 280) -> list[dict]:
    """Build a sun_profile + 7 planet_slots. Returns the planet docs."""
    now = datetime.utcnow()
    sun = {
        "_id": _new_oid(), "user_id": user_id,
        "display_name": display_name,
        "subtitle": "", "about_me": "",
        "values": [],
        "ai_tone": "supportive",
        "planning_intensity": "balanced",
        "reminder_style": "digest",
        "theme": {**_default_theme(), "hue": theme_hue},
        "updated_at": now,
    }
    db.collection("sun_profiles").insert_one(sun)

    planets: list[dict] = []
    for i, p in enumerate(DEFAULT_ACTIVE_PLANETS):
        planets.append({
            "_id": _new_oid(), "user_id": user_id,
            "position": i, "is_active": True, "pinned": False,
            "locked_until": None,
            "module_type": p["module_type"], "title": p["title"],
            "color": p["color"], "icon": p["icon"],
            "description": "",
            "created_at": now, "last_activated_at": now,
        })
    for i, p in enumerate(DEFAULT_DORMANT_PLANETS):
        planets.append({
            "_id": _new_oid(), "user_id": user_id,
            "position": 4 + i, "is_active": False, "pinned": False,
            "locked_until": None,
            "module_type": p["module_type"], "title": p["title"],
            "color": p["color"], "icon": p["icon"],
            "description": "",
            "created_at": now, "last_activated_at": None,
        })
    db.collection("planets").insert_many(planets)
    return planets


def seed() -> None:
    if db.collection("tenants").count() > 0:
        return

    t1, t2 = _new_oid(), _new_oid()
    db.collection("tenants").insert_many([
        {"_id": t1, "name": "Atlas Studio", "plan": "pro",
         "created_at": datetime.utcnow()},
        {"_id": t2, "name": "Solo HQ", "plan": "free",
         "created_at": datetime.utcnow()},
    ])

    ada, remy, jules = _new_oid(), _new_oid(), _new_oid()
    db.collection("users").insert_many([
        {"_id": ada, "tenant_id": t1, "email": "ada@atlas.studio",
         "name": "Ada Vance", "role": "owner",
         "avatar": "https://api.dicebear.com/7.x/notionists/svg?seed=Ada"},
        {"_id": remy, "tenant_id": t1, "email": "remy@atlas.studio",
         "name": "Remy Okafor", "role": "member",
         "avatar": "https://api.dicebear.com/7.x/notionists/svg?seed=Remy"},
        {"_id": jules, "tenant_id": t2, "email": "jules@solo.hq",
         "name": "Jules Park", "role": "owner",
         "avatar": "https://api.dicebear.com/7.x/notionists/svg?seed=Jules"},
    ])

    # Create solar systems
    ada_planets = _create_solar_system(ada, "Ada", theme_hue=280)
    _create_solar_system(remy, "Remy", theme_hue=200)
    _create_solar_system(jules, "Jules", theme_hue=30)

    # Personalise Ada's sun for the demo
    db.collection("sun_profiles").update_one(
        {"user_id": ada},
        {"$set": {
            "subtitle": "Athlete · builder · long-term player",
            "about_me": (
                "Trying to keep four pillars balanced: body, rituals, capital, "
                "learning. I treat my system like a portfolio — rebalance "
                "weekly, no fast moves."
            ),
            "values": ["consistency", "curiosity", "honesty", "calm intensity"],
        }},
    )

    # ---------- Generate 90 days of module data for Ada ----------
    rng = random.Random(42)
    today = date.today()
    start = today - timedelta(days=89)

    # Map module_type -> planet_id for Ada
    pmap = {p["module_type"]: p["_id"] for p in ada_planets}

    # Habits
    habits = [
        {"_id": _new_oid(), "user_id": ada, "planet_id": pmap["habits"],
         "name": "Read 20 pages", "cadence": "daily",
         "color": "#7c3aed", "icon": "book", "created_at": start},
        {"_id": _new_oid(), "user_id": ada, "planet_id": pmap["habits"],
         "name": "Meditate", "cadence": "daily",
         "color": "#0ea5e9", "icon": "leaf", "created_at": start},
        {"_id": _new_oid(), "user_id": ada, "planet_id": pmap["habits"],
         "name": "No sugar", "cadence": "weekdays",
         "color": "#f43f5e", "icon": "ban", "created_at": start},
        {"_id": _new_oid(), "user_id": ada, "planet_id": pmap["habits"],
         "name": "Cold shower", "cadence": "daily",
         "color": "#22d3ee", "icon": "snowflake", "created_at": start},
    ]
    db.collection("habits").insert_many(habits)

    for i in range(90):
        d = start + timedelta(days=i)
        phase = math.sin(2 * math.pi * i / 7) * 0.25
        trend = i / 180.0
        discipline = max(0.0, min(1.0, 0.55 + phase + trend + rng.uniform(-0.18, 0.18)))

        # Habit checks
        for h in habits:
            if h["cadence"] == "weekdays" and d.weekday() >= 5:
                continue
            if rng.random() < discipline:
                db.collection("habit_checks").insert_one({
                    "_id": _new_oid(), "user_id": ada,
                    "planet_id": pmap["habits"],
                    "habit_id": h["_id"], "on": d,
                })

        # Fitness
        if rng.random() < 0.55 + 0.35 * discipline:
            kind = rng.choice(["run", "lift", "ride", "yoga", "hiit", "walk"])
            base_dur = {"run": 38, "lift": 50, "ride": 60, "yoga": 35,
                        "hiit": 25, "walk": 45}[kind]
            dur = base_dur + rng.uniform(-8, 12)
            intensity = max(2, min(10, int(round(4 + 5 * discipline + rng.uniform(-1, 1)))))
            db.collection("exercises").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["fitness"],
                "kind": kind, "duration_min": round(dur, 1),
                "intensity": intensity, "trimp": round(dur * intensity, 1),
                "on": d, "notes": None,
            })

        # Finance
        if d.day == 1:
            db.collection("transactions").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["finance"],
                "kind": "income", "amount": 4800.0, "category": "salary",
                "description": "Monthly salary", "on": d,
            })
        if d.weekday() == 4 and rng.random() < 0.4:
            db.collection("transactions").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["finance"],
                "kind": "income", "amount": round(rng.uniform(120, 480), 2),
                "category": "side_income", "description": "Freelance", "on": d,
            })
        db.collection("transactions").insert_one({
            "_id": _new_oid(), "user_id": ada, "planet_id": pmap["finance"],
            "kind": "expense",
            "amount": round(rng.uniform(8, 22) + (1 - discipline) * 14, 2),
            "category": "food", "description": "Meals", "on": d,
        })
        if rng.random() < 0.35:
            db.collection("transactions").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["finance"],
                "kind": "expense", "amount": round(rng.uniform(5, 18), 2),
                "category": "transport", "description": "Transit", "on": d,
            })
        if rng.random() < 0.55 * (1 - discipline):
            db.collection("transactions").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["finance"],
                "kind": "expense",
                "amount": round(rng.uniform(20, 140), 2),
                "category": rng.choice(["shopping", "entertainment"]),
                "description": "Impulse buy", "on": d,
            })
        if d.day == 5:
            db.collection("transactions").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["finance"],
                "kind": "expense", "amount": 1450.0, "category": "housing",
                "description": "Rent", "on": d,
            })

        # Study — 3-5 sessions a week, focus correlated with discipline
        if rng.random() < 0.45 + 0.3 * discipline:
            kind = rng.choice(["lecture", "reading", "problem_set", "project", "revision"])
            subject = rng.choice([
                "Linear Algebra", "Distributed Systems", "Greek History",
                "Mandarin", "Statistics", "Design Patterns",
            ])
            dur = rng.uniform(25, 90)
            focus = max(1, min(10, int(round(5 + 4 * discipline + rng.uniform(-1, 1)))))
            db.collection("study_sessions").insert_one({
                "_id": _new_oid(), "user_id": ada, "planet_id": pmap["study"],
                "kind": kind, "subject": subject,
                "duration_min": round(dur, 1), "focus": focus,
                "mastery_delta": round(focus * dur / 60.0, 2),
                "notes": None, "on": d,
            })

    # Subscriptions
    db.collection("subscriptions").insert_many([
        {"_id": _new_oid(), "tenant_id": t1, "plan": "pro",
         "status": "active", "renews_on": today + timedelta(days=20)},
        {"_id": _new_oid(), "tenant_id": t2, "plan": "free",
         "status": "active", "renews_on": None},
    ])

    # A friendly welcome notification
    db.collection("notifications").insert_many([
        {"_id": _new_oid(), "user_id": ada, "kind": "system",
         "text": "Your system is calibrated — 4 active planets, 3 dormant.",
         "link": None, "created_at": datetime.utcnow(), "read_at": None},
        {"_id": _new_oid(), "user_id": ada, "kind": "review",
         "text": "Your weekly review is ready.",
         "link": "/review", "created_at": datetime.utcnow(), "read_at": None},
    ])
