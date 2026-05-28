import type {
  AccessGrant, ExerciseEntry, Habit, HabitCheck, InsightsResponse,
  Invitation, Notification, PlanInfo, Plan, PlanetSlot,
  ReviewResponse, Session, StudySession, Subscription, SunProfile, Theme,
  Txn, VisitView,
} from "./types";

function H(token?: string | null): HeadersInit {
  return token
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : { "Content-Type": "application/json" };
}

async function J<T>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(path, init);
  if (!r.ok) {
    let msg = r.statusText;
    try {
      const j = await r.json();
      msg = j.detail || msg;
    } catch {}
    throw new Error(msg);
  }
  if (r.status === 204) return undefined as unknown as T;
  return r.json();
}

export const api = {
  // Auth
  login: (email: string) =>
    J<Session>("/api/auth/login", {
      method: "POST", headers: H(),
      body: JSON.stringify({ email }),
    }),
  demoUsers: () =>
    J<{ email: string; name: string; avatar: string; tenant_name: string; plan: Plan }[]>(
      "/api/auth/demo-users",
    ),
  me: (t: string) => J<Session>("/api/auth/me", { headers: H(t) }),

  // Sun
  sun: (t: string) => J<SunProfile>("/api/sun", { headers: H(t) }),
  updateSun: (t: string, patch: Partial<SunProfile> & { theme?: Partial<Theme> }) =>
    J<SunProfile>("/api/sun", {
      method: "PATCH", headers: H(t), body: JSON.stringify(patch),
    }),

  // Planets
  planets: (t: string) => J<PlanetSlot[]>("/api/planets", { headers: H(t) }),
  planet: (t: string, id: string) =>
    J<PlanetSlot>(`/api/planets/${id}`, { headers: H(t) }),
  updatePlanet: (t: string, id: string, patch: Partial<PlanetSlot>) =>
    J<PlanetSlot>(`/api/planets/${id}`, {
      method: "PATCH", headers: H(t), body: JSON.stringify(patch),
    }),
  swapPlanets: (t: string, dormantId: string, activeId: string) =>
    J<PlanetSlot[]>(`/api/planets/${dormantId}/activate/${activeId}`, {
      method: "POST", headers: H(t),
    }),

  // Modules (planet-scoped)
  exercise: {
    list: (t: string, p: string) =>
      J<ExerciseEntry[]>(`/api/planets/${p}/exercise`, { headers: H(t) }),
    add: (t: string, p: string, body: Partial<ExerciseEntry>) =>
      J<ExerciseEntry>(`/api/planets/${p}/exercise`, {
        method: "POST", headers: H(t), body: JSON.stringify(body),
      }),
    del: (t: string, p: string, id: string) =>
      J<void>(`/api/planets/${p}/exercise/${id}`, {
        method: "DELETE", headers: H(t),
      }),
  },
  habits: {
    list: (t: string, p: string) =>
      J<Habit[]>(`/api/planets/${p}/habits`, { headers: H(t) }),
    add: (t: string, p: string, body: Partial<Habit>) =>
      J<Habit>(`/api/planets/${p}/habits`, {
        method: "POST", headers: H(t), body: JSON.stringify(body),
      }),
    del: (t: string, p: string, id: string) =>
      J<void>(`/api/planets/${p}/habits/${id}`, {
        method: "DELETE", headers: H(t),
      }),
    check: (t: string, p: string, habit_id: string, on?: string) =>
      J<HabitCheck>(`/api/planets/${p}/habits/check`, {
        method: "POST", headers: H(t),
        body: JSON.stringify({ habit_id, on }),
      }),
    checks: (t: string, p: string) =>
      J<HabitCheck[]>(`/api/planets/${p}/habits/checks`, { headers: H(t) }),
  },
  finance: {
    list: (t: string, p: string) =>
      J<Txn[]>(`/api/planets/${p}/txns`, { headers: H(t) }),
    add: (t: string, p: string, body: Partial<Txn>) =>
      J<Txn>(`/api/planets/${p}/txns`, {
        method: "POST", headers: H(t), body: JSON.stringify(body),
      }),
    del: (t: string, p: string, id: string) =>
      J<void>(`/api/planets/${p}/txns/${id}`, {
        method: "DELETE", headers: H(t),
      }),
  },
  study: {
    list: (t: string, p: string) =>
      J<StudySession[]>(`/api/planets/${p}/study`, { headers: H(t) }),
    add: (t: string, p: string, body: Partial<StudySession>) =>
      J<StudySession>(`/api/planets/${p}/study`, {
        method: "POST", headers: H(t), body: JSON.stringify(body),
      }),
    del: (t: string, p: string, id: string) =>
      J<void>(`/api/planets/${p}/study/${id}`, {
        method: "DELETE", headers: H(t),
      }),
  },

  // Invites
  invites: {
    list: (t: string) => J<Invitation[]>("/api/invites", { headers: H(t) }),
    create: (t: string, body: Partial<Invitation> & {
      scope_type?: string;
      access_level?: string;
      expires_in_days?: number | null;
      max_redemptions?: number;
      requires_owner_approval?: boolean;
      scope_planet_ids?: string[];
      note?: string | null;
    }) =>
      J<Invitation>("/api/invites", {
        method: "POST", headers: H(t), body: JSON.stringify(body),
      }),
    revoke: (t: string, id: string) =>
      J<void>(`/api/invites/${id}`, { method: "DELETE", headers: H(t) }),
    redeem: (t: string, code: string) =>
      J<AccessGrant>("/api/invites/redeem", {
        method: "POST", headers: H(t),
        body: JSON.stringify({ code }),
      }),
    grantedToMe: (t: string) =>
      J<AccessGrant[]>("/api/invites/granted-to-me", { headers: H(t) }),
    grantedByMe: (t: string) =>
      J<AccessGrant[]>("/api/invites/granted-by-me", { headers: H(t) }),
    revokeGrant: (t: string, id: string) =>
      J<void>(`/api/invites/grants/${id}`, { method: "DELETE", headers: H(t) }),
  },

  // Visit
  visit: (t: string, ownerId: string) =>
    J<VisitView>(`/api/visit/${ownerId}`, { headers: H(t) }),

  // Review
  review: (t: string) => J<ReviewResponse>("/api/review", { headers: H(t) }),

  // Notifications
  notifications: (t: string) =>
    J<Notification[]>("/api/notifications", { headers: H(t) }),
  markRead: (t: string, id: string) =>
    J<void>(`/api/notifications/${id}/read`, {
      method: "POST", headers: H(t),
    }),

  // Billing
  plans: () => J<Record<string, PlanInfo>>("/api/billing/plans"),
  subscription: (t: string) =>
    J<Subscription>("/api/billing/subscription", { headers: H(t) }),
  checkout: (t: string, plan: Plan) =>
    J<Subscription>("/api/billing/checkout", {
      method: "POST", headers: H(t), body: JSON.stringify({ plan }),
    }),

  // Insights
  insights: (t: string, days = 60) =>
    J<InsightsResponse>(`/api/insights?days=${days}`, { headers: H(t) }),
};
