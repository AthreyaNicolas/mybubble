export type Plan = "free" | "pro" | "studio";

export interface Tenant { _id: string; name: string; plan: Plan; }
export interface User {
  _id: string; tenant_id: string; email: string;
  name: string; avatar: string; role: "owner" | "member";
}
export interface Session { token: string; user: User; tenant: Tenant; }

export type AITone = "supportive" | "direct" | "playful" | "stoic";
export type PlanningIntensity = "gentle" | "balanced" | "intense";
export type ReminderStyle = "quiet" | "digest" | "frequent";

export interface Theme {
  hue: number;             // 0-360
  glow: number;            // 0-100
  material: "plasma" | "crystal" | "matte" | "liquid";
  background: "void" | "nebula" | "dusk" | "aurora";
  font_mood: "editorial" | "tech" | "soft";
}

export interface SunProfile {
  _id: string;
  user_id: string;
  display_name: string;
  subtitle: string;
  about_me: string;
  values: string[];
  ai_tone: AITone;
  planning_intensity: PlanningIntensity;
  reminder_style: ReminderStyle;
  theme: Theme;
  updated_at: string;
}

export type ModuleType =
  | "fitness" | "habits" | "finance" | "study"
  | "reading" | "mindfulness" | "work" | "relationships"
  | "creative" | "custom" | "reserve";

export interface PlanetSlot {
  _id: string;
  user_id: string;
  position: number;
  is_active: boolean;
  pinned: boolean;
  locked_until: string | null;
  module_type: ModuleType;
  title: string;
  color: string;
  icon: string;
  description: string;
  created_at: string;
  last_activated_at: string | null;
}

export type ScopeType = "system" | "selected_planets" | "shared_planet";
export type AccessLevel =
  | "view_sun_only" | "view_selected_planets"
  | "view_full_system" | "interact_shared_planet";

export interface Invitation {
  _id: string;
  code: string;
  owner_user_id: string;
  scope_type: ScopeType;
  scope_planet_ids: string[];
  access_level: AccessLevel;
  expires_at: string | null;
  max_redemptions: number;
  redemption_count: number;
  requires_owner_approval: boolean;
  revoked_at: string | null;
  created_at: string;
  note: string | null;
}

export interface AccessGrant {
  _id: string;
  owner_user_id: string;
  grantee_user_id: string;
  scope_type: ScopeType;
  scope_planet_ids: string[];
  access_level: AccessLevel;
  starts_at: string;
  ends_at: string | null;
  revoked_at: string | null;
  invitation_id: string | null;
}

export interface VisitView {
  owner_name: string;
  owner_avatar: string;
  access_level: AccessLevel;
  scope_type: ScopeType;
  expires_at: string | null;
  sun: SunProfile;
  planets: PlanetSlot[];
  grant_id: string;
}

export interface FocusScore {
  planet_id: string;
  score: number;
  momentum: number;
  last_active: string | null;
  rationale: string;
}
export interface ReviewSuggestion {
  kind: "swap" | "activate_dormant" | "demote_stale" | "pin" | "ok";
  planet_id: string;
  other_planet_id: string | null;
  reason: string;
}
export interface ReviewResponse {
  scores: FocusScore[];
  suggestions: ReviewSuggestion[];
  headline: string;
}

export interface Notification {
  _id: string;
  user_id: string;
  kind: "review" | "invite_redeemed" | "visitor_request" | "shared_planet" | "system";
  text: string;
  link: string | null;
  created_at: string;
  read_at: string | null;
}

export type ExerciseKind = "run" | "lift" | "ride" | "swim" | "yoga" | "walk" | "hiit";
export interface ExerciseEntry {
  _id: string; planet_id: string;
  kind: ExerciseKind; duration_min: number; intensity: number;
  trimp: number; on: string; notes?: string | null;
}
export interface Habit {
  _id: string; planet_id: string;
  name: string; cadence: "daily" | "weekdays" | "weekly";
  color: string; icon: string; created_at: string;
}
export interface HabitCheck { _id: string; habit_id: string; on: string; }

export type TxnKind = "income" | "expense";
export type Category =
  | "salary" | "side_income" | "investment"
  | "housing" | "food" | "transport" | "entertainment"
  | "health" | "shopping" | "savings" | "other";
export interface Txn {
  _id: string; planet_id: string;
  kind: TxnKind; amount: number; category: Category;
  description: string; on: string;
}

export type StudyKind = "lecture" | "reading" | "problem_set" | "project" | "revision";
export interface StudySession {
  _id: string; planet_id: string;
  kind: StudyKind; subject: string;
  duration_min: number; focus: number; mastery_delta: number;
  notes?: string | null; on: string;
}

export interface CorrelationCell { a: string; b: string; r: number; n: number; }
export interface TrendPoint {
  on: string;
  exercise_load: number; habit_momentum: number;
  savings_rate: number; throughline: number;
}
export interface InsightsResponse {
  trend: TrendPoint[];
  correlations: CorrelationCell[];
  headline: string;
  throughline_score: number;
  acwr: number;
  sub_scores: Record<string, number>;
}

export interface PlanInfo {
  name: string; price_monthly: number; tagline: string; perks: string[];
}
export interface Subscription {
  tenant_id: string; plan: Plan;
  status: "active" | "canceled" | "trialing";
  renews_on?: string | null;
}
