"""
Pydantic schemas for MyBubble.

The product model is:
- A *user* owns a private *solar system*.
- The solar system has 1 sun_profile + 7 planet_slots (4 active, 3 dormant).
- Each planet slot is bound to a module_type that decides which renderer
  shows on the detail drawer.
- Other users can only access the system through an explicit invitation
  code that produces an access_grant scoped to system/planet/shared_planet.
"""
from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator


# ---------- Tenancy / users ----------

Plan = Literal["free", "pro", "studio"]


class Tenant(BaseModel):
    id: str = Field(alias="_id")
    name: str
    plan: Plan = "free"
    created_at: datetime
    model_config = {"populate_by_name": True}


class User(BaseModel):
    id: str = Field(alias="_id")
    tenant_id: str
    email: str
    name: str
    avatar: str
    role: Literal["owner", "member"] = "member"
    model_config = {"populate_by_name": True}


class Session(BaseModel):
    token: str
    user: User
    tenant: Tenant


# ---------- Sun profile (identity + theme + AI prefs) ----------

AITone = Literal["supportive", "direct", "playful", "stoic"]
PlanningIntensity = Literal["gentle", "balanced", "intense"]
ReminderStyle = Literal["quiet", "digest", "frequent"]


class Theme(BaseModel):
    """Live aesthetic — applied across the whole UI."""
    hue: int = Field(280, ge=0, le=360)        # primary color hue
    glow: int = Field(60, ge=0, le=100)        # 0 = flat, 100 = corona
    material: Literal["plasma", "crystal", "matte", "liquid"] = "plasma"
    background: Literal["void", "nebula", "dusk", "aurora"] = "nebula"
    font_mood: Literal["editorial", "tech", "soft"] = "editorial"


class SunProfileIn(BaseModel):
    display_name: str | None = None
    subtitle: str | None = None
    about_me: str | None = None
    values: list[str] | None = None
    ai_tone: AITone | None = None
    planning_intensity: PlanningIntensity | None = None
    reminder_style: ReminderStyle | None = None
    theme: Theme | None = None


class SunProfile(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    display_name: str
    subtitle: str = ""
    about_me: str = ""
    values: list[str] = Field(default_factory=list)
    ai_tone: AITone = "supportive"
    planning_intensity: PlanningIntensity = "balanced"
    reminder_style: ReminderStyle = "digest"
    theme: Theme
    updated_at: datetime
    model_config = {"populate_by_name": True}


# ---------- Planets ----------

ModuleType = Literal[
    "fitness", "habits", "finance", "study",
    "reading", "mindfulness", "work", "relationships",
    "creative", "custom", "reserve",
]


class PlanetSlotIn(BaseModel):
    """Partial update for a slot."""
    title: str | None = None
    module_type: ModuleType | None = None
    color: str | None = None
    icon: str | None = None
    is_active: bool | None = None
    pinned: bool | None = None
    description: str | None = None


class PlanetSlot(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    position: int = Field(ge=0, le=6)
    is_active: bool                         # 4 must be active, 3 dormant
    pinned: bool = False
    locked_until: date | None = None
    module_type: ModuleType
    title: str
    color: str
    icon: str
    description: str = ""
    created_at: datetime
    last_activated_at: datetime | None = None
    model_config = {"populate_by_name": True}


# ---------- Invitations & access (the heart of MyBubble's privacy story) ----------

ScopeType = Literal["system", "selected_planets", "shared_planet"]
AccessLevel = Literal[
    "view_sun_only",
    "view_selected_planets",
    "view_full_system",
    "interact_shared_planet",
]


class InvitationIn(BaseModel):
    scope_type: ScopeType = "system"
    scope_planet_ids: list[str] | None = None  # used when scope_type == selected_planets
    access_level: AccessLevel = "view_full_system"
    expires_in_days: int | None = 7
    max_redemptions: int = 1
    requires_owner_approval: bool = False
    note: str | None = None

    @field_validator("scope_planet_ids")
    @classmethod
    def _no_dupes(cls, v):
        if v is None:
            return v
        return list(dict.fromkeys(v))


class Invitation(BaseModel):
    id: str = Field(alias="_id")
    code: str                                # 12-char human-readable; in real life store hash
    owner_user_id: str
    scope_type: ScopeType
    scope_planet_ids: list[str] = Field(default_factory=list)
    access_level: AccessLevel
    expires_at: datetime | None = None
    max_redemptions: int
    redemption_count: int = 0
    requires_owner_approval: bool = False
    revoked_at: datetime | None = None
    created_at: datetime
    note: str | None = None
    model_config = {"populate_by_name": True}


class InvitationRedemption(BaseModel):
    id: str = Field(alias="_id")
    invitation_id: str
    redeemed_by_user_id: str
    redeemed_at: datetime
    status: Literal["pending", "approved", "denied", "active", "expired", "revoked"]
    model_config = {"populate_by_name": True}


class AccessGrant(BaseModel):
    id: str = Field(alias="_id")
    owner_user_id: str
    grantee_user_id: str
    scope_type: ScopeType
    scope_planet_ids: list[str] = Field(default_factory=list)
    access_level: AccessLevel
    starts_at: datetime
    ends_at: datetime | None = None
    revoked_at: datetime | None = None
    invitation_id: str | None = None
    model_config = {"populate_by_name": True}


class RedeemIn(BaseModel):
    code: str


# ---------- Shared planets ----------


class SharedPlanetIn(BaseModel):
    title: str
    module_type: ModuleType
    description: str = ""
    invite_user_ids: list[str] = Field(default_factory=list)


class SharedPlanet(BaseModel):
    id: str = Field(alias="_id")
    owner_user_id: str
    title: str
    module_type: ModuleType
    description: str
    status: Literal["active", "archived"]
    created_at: datetime
    model_config = {"populate_by_name": True}


class SharedPlanetMember(BaseModel):
    id: str = Field(alias="_id")
    shared_planet_id: str
    user_id: str
    role: Literal["owner", "editor", "viewer"]
    joined_at: datetime
    left_at: datetime | None = None
    model_config = {"populate_by_name": True}


# ---------- Existing module data (fitness / habits / finance / study) ----------

ExerciseKind = Literal["run", "lift", "ride", "swim", "yoga", "walk", "hiit"]


class ExerciseEntryIn(BaseModel):
    kind: ExerciseKind
    duration_min: float = Field(ge=1, le=600)
    intensity: int = Field(ge=1, le=10)
    notes: str | None = None
    on: date | None = None


class ExerciseEntry(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    planet_id: str
    kind: ExerciseKind
    duration_min: float
    intensity: int
    trimp: float
    on: date
    notes: str | None = None
    model_config = {"populate_by_name": True}


class HabitIn(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    cadence: Literal["daily", "weekdays", "weekly"] = "daily"
    color: str = "#7c3aed"
    icon: str = "sparkles"


class Habit(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    planet_id: str
    name: str
    cadence: Literal["daily", "weekdays", "weekly"]
    color: str
    icon: str
    created_at: date
    model_config = {"populate_by_name": True}


class HabitCheckIn(BaseModel):
    habit_id: str
    on: date | None = None


class HabitCheck(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    planet_id: str
    habit_id: str
    on: date
    model_config = {"populate_by_name": True}


TxnKind = Literal["income", "expense"]
Category = Literal[
    "salary", "side_income", "investment",
    "housing", "food", "transport", "entertainment",
    "health", "shopping", "savings", "other",
]


class TxnIn(BaseModel):
    kind: TxnKind
    amount: float = Field(gt=0)
    category: Category
    description: str = ""
    on: date | None = None


class Txn(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    planet_id: str
    kind: TxnKind
    amount: float
    category: Category
    description: str
    on: date
    model_config = {"populate_by_name": True}


# Study module — new
StudyKind = Literal["lecture", "reading", "problem_set", "project", "revision"]


class StudySessionIn(BaseModel):
    kind: StudyKind
    subject: str
    duration_min: float = Field(ge=1, le=600)
    focus: int = Field(ge=1, le=10)
    notes: str | None = None
    on: date | None = None


class StudySession(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    planet_id: str
    kind: StudyKind
    subject: str
    duration_min: float
    focus: int                       # self-rated deep work 1-10
    mastery_delta: float             # computed: focus * duration / 60, weighted
    notes: str | None = None
    on: date
    model_config = {"populate_by_name": True}


# ---------- Billing ----------


class CheckoutIn(BaseModel):
    plan: Plan


class Subscription(BaseModel):
    tenant_id: str
    plan: Plan
    status: Literal["active", "canceled", "trialing"]
    renews_on: date | None = None


# ---------- Notifications + review ----------


class Notification(BaseModel):
    id: str = Field(alias="_id")
    user_id: str
    kind: Literal["review", "invite_redeemed", "visitor_request", "shared_planet", "system"]
    text: str
    link: str | None = None
    created_at: datetime
    read_at: datetime | None = None
    model_config = {"populate_by_name": True}


class FocusScore(BaseModel):
    planet_id: str
    score: float                  # 0-100
    momentum: float               # signed -1..+1
    last_active: date | None = None
    rationale: str


class ReviewSuggestion(BaseModel):
    kind: Literal["swap", "activate_dormant", "demote_stale", "pin", "ok"]
    planet_id: str
    other_planet_id: str | None = None
    reason: str


class ReviewResponse(BaseModel):
    scores: list[FocusScore]
    suggestions: list[ReviewSuggestion]
    headline: str


# ---------- Insights (kept for compatibility / cross-domain view) ----------


class CorrelationCell(BaseModel):
    a: str
    b: str
    r: float
    n: int


class TrendPoint(BaseModel):
    on: date
    exercise_load: float
    habit_momentum: float
    savings_rate: float
    throughline: float


class InsightsResponse(BaseModel):
    trend: list[TrendPoint]
    correlations: list[CorrelationCell]
    headline: str
    throughline_score: float
    acwr: float
    sub_scores: dict[str, float]
