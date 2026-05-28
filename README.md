# Throughline

> Body, habits, money — in one signal.

A multi-tenant SaaS prototype that unifies exercise, habit, and finance
tracking, and surfaces the **statistical line running through all three**.

## What's interesting about it

- **Pannable tabs** — Exercise / Habits / Finance / Insights are siblings; drag
  horizontally on the canvas, click tabs, or use ← → arrow keys to navigate.
- **Real algorithms, not placeholders:**
  - **TRIMP** (training impulse = duration × intensity) per session, summed daily.
  - **ACWR** (Acute:Chronic Workload Ratio) — 7-day vs 28-day EWMA of TRIMP;
    sweet spot 0.8–1.3 (sports-medicine standard for injury risk).
  - **Habit momentum** — EWMA (α=0.25) of daily completion rate, plus a
    log-saturated streak bonus. Doesn't reset to zero from one missed day.
  - **Rolling savings rate** — 14-day window over income and expense.
  - **Shannon entropy** of expense categories (diversification metric).
  - **Throughline composite** — weighted geometric mean of the three sub-scores;
    neglecting any single pillar drags the whole down.
  - **Pearson r** across daily series for cross-domain correlations.
- **The Correlation Lens** — the standout feature. A live local-window Pearson
  scrubber: drag across the chart and the three heat-strip cells underneath
  pulse in real time, showing whether (for example) your exercise consistency
  actually drives your savings rate in *this* slice of the timeline.
- **Multi-tenant** — every document is scoped by `tenant_id` + `user_id`.
  Tenants have plans (`free` / `pro` / `studio`); the free plan is gated to
  3 habits to demonstrate the upgrade flow.
- **Premium UI** — Tailwind, Framer Motion, Recharts, glassmorphism cards,
  metric rings, animated tab pills, and a custom landing page.

## Stack

| Layer    | Choice                                          |
|----------|-------------------------------------------------|
| Frontend | React 18 + TypeScript + Vite + Tailwind + Framer Motion + Recharts + Lucide |
| Backend  | FastAPI + Pydantic v2                           |
| Database | Mock MongoDB-style in-memory store (`MockMongo`) |
| Auth     | Mock Auth0-style bearer-token sessions           |
| Payments | Mock Stripe-style checkout & subscription docs   |

## Project structure

```
throughline/
  backend/
    requirements.txt
    app/
      main.py            # FastAPI app + CORS + lifespan seeding
      db.py              # MockMongo with ObjectId-like _ids
      models.py          # Pydantic v2 schemas
      auth.py            # Mock Auth0 — Bearer mock_<user_id>
      scoring.py         # TRIMP, ACWR, EWMA, Pearson, throughline composite
      seed.py            # 2 tenants, 3 users, 90 days of realistic time-series
      routes/
        auth.py          # /api/auth/{login, me, demo-users}
        exercise.py      # /api/exercise CRUD
        habits.py        # /api/habits CRUD + /check toggle (plan-gated)
        finance.py       # /api/finance/txns CRUD
        billing.py       # /api/billing/{plans, subscription, checkout}
        insights.py      # /api/insights — the analytical roll-up
  frontend/
    package.json
    vite.config.ts       # /api proxy -> 127.0.0.1:8000
    src/
      App.tsx            # Router (no library — small explicit state machine)
      lib/
        api.ts           # Typed fetch client
        auth.tsx         # AuthProvider + useAuth (localStorage token)
        types.ts
      components/
        TopBar.tsx
        TabPanner.tsx    # Pannable strip (Framer Motion drag + spring)
        Card.tsx
        MetricRing.tsx
      pages/
        Landing.tsx
        Login.tsx        # Mock users surfaced for one-click sign-in
        Pricing.tsx
        AppShell.tsx     # Wires TopBar + TabPanner + 4 tabs
        tabs/
          ExerciseTab.tsx
          HabitsTab.tsx
          FinanceTab.tsx
          InsightsTab.tsx  # The Correlation Lens
```

## Setup

### Backend

```powershell
cd throughline/backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### Frontend

```powershell
cd throughline/frontend
npm install
```

## Run

Two terminals.

**Terminal 1 — backend (port 8000):**

```powershell
cd throughline/backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — frontend (port 5173):**

```powershell
cd throughline/frontend
npm run dev
```

Open http://localhost:5173

## Demo users

The login screen lists seeded users (one-click sign-in). All three
already exist in the in-memory store after the backend boots.

| Email                | Tenant        | Plan |
|----------------------|---------------|------|
| ada@atlas.studio     | Atlas Studio  | pro  |
| remy@atlas.studio    | Atlas Studio  | pro  |
| jules@solo.hq        | Solo HQ       | free |

**Ada** is the recommended demo — she has 90 days of seeded data so every
chart and the Correlation Lens light up immediately. The seeded data is
generated from an underlying "discipline" wave so genuine correlations
exist between the three domains for the lens to surface.

## How the mocked Auth0 / Mongo / Stripe flows work

### Auth0 (mocked)

- `POST /api/auth/login` accepts a seeded email and returns a session with
  an opaque bearer token `mock_<user_id>`. The frontend stores it in
  `localStorage` and sends it as `Authorization: Bearer ...`.
- `current_session` is a FastAPI dependency that decodes the mock token by
  looking up the user. **Swap-in point:** replace this single function with
  an Auth0 JWT verifier and the rest of the route layer stays unchanged.

### MongoDB (mocked)

- `app/db.py` exposes `db.collection("...")` with `insert_one`, `find`,
  `find_one`, `update_one`, `delete_one`, `count`. Documents are dicts with
  24-hex-string `_id`s (mimicking ObjectIds).
- **Swap-in point:** replace `MockCollection` with an async Motor collection
  and `await` at the call sites in `app/routes/*`.

### Stripe (mocked)

- `GET /api/billing/plans` returns the three pricing tiers.
- `POST /api/billing/checkout` flips the tenant's plan and writes a
  subscription doc with a `renews_on` 30 days out.
- **Swap-in point:** swap `mock_checkout` for `stripe.checkout.Session.create`
  and add a `POST /api/billing/webhook` route to react to
  `checkout.session.completed` and `customer.subscription.updated`.
- The free plan is gated to 3 habits in `routes/habits.py` to demonstrate the
  upgrade prompt.

## The standout interactive feature

**The Correlation Lens** (Insights tab).

The three domain sub-scores are rendered as overlaid normalised time series
plus the composite Throughline trace. As you move the cursor across the
chart, three heat cells underneath recompute Pearson *r* inside a moving
window centred at the cursor. The cells re-colour live; positive
correlations glow purple/cyan/amber blends, negative correlations turn
rose.

A window-size slider lets you see how the correlation tightens or breaks
down at different scales — a critical UX detail because correlations can
appear strong at 7-day windows and dissolve at 28-day windows, or vice
versa. The headline up top picks the strongest absolute correlation from
the full window and writes a one-line interpretation in plain English.

## Algorithms in plain English

| Score | Formula | Why this shape |
|-------|---------|----------------|
| TRIMP | duration × intensity (RPE 1–10) | Standard simple training-impulse |
| ACWR | EWMA₇/EWMA₂₈ of TRIMP | Sweet spot 0.8–1.3; sport-science norm |
| Exercise sub-score | gaussian centred at ACWR=1.0 (σ=0.35), × volume factor | Penalises both detraining and spikes |
| Habit momentum | EWMA(α=0.25) of daily completion rate | Robust to single missed days |
| Habit streak bonus | log1p(streak) / log1p(30) | Diminishing returns past 30 days |
| Savings rate | (income − expense) / income, 14-day rolling | Standard rolling cashflow |
| Finance sub-score | 50 + 50·tanh(2·savings) | Saturates either end; 0 saving → 50 |
| Throughline | 100·(ex/100)^.34 · (hb/100)^.33 · (fn/100)^.33 | Geometric mean — neglecting one drags all |
| Pearson r | usual definition | Cross-domain correlations |
| Expense entropy | Σ−p·log₂(p) over category shares | Diversification of spending |

## Suggested next steps to make this production-ready

1. **Real Auth0** — replace `current_session` with an Auth0 JWT verifier
   (jose). Add Universal Login from the frontend.
2. **Real MongoDB** — swap `MockCollection` for Motor's
   `AsyncIOMotorCollection`; await call sites. Add indexes on
   `(tenant_id, user_id, on)` for all time-series collections.
3. **Real Stripe** — replace `mock_checkout` with
   `stripe.checkout.Session.create` and add a signed webhook handler at
   `/api/billing/webhook`. Move the plan-gate logic into a `feature_flags`
   helper keyed by plan.
4. **Background recompute** — `/api/insights` recomputes the full trend on
   every request. Move to a daily materialised view (cron writing a
   `daily_rollups` collection) and serve from cache.
5. **Tenant isolation tests** — fuzz test that every endpoint refuses to
   leak documents across `tenant_id`s.
6. **Data export** — CSV/JSON export gated to Pro for compliance with
   personal-data portability expectations.
7. **Notification hooks** — daily/weekly digest emails using the Throughline
   headline already produced by `routes/insights.py::_craft_headline`.
8. **Charts to add** — calendar heatmap (GitHub-style) for habits across a
   full year; a small Monte Carlo for finance projecting net-worth runway.
9. **Mobile** — the tab-panner is already touch-friendly; wrap with Capacitor
   for an iOS/Android shell.
10. **Real ML** — once you have ≥6 months of multi-user data, fit a
    per-user linear model with `exercise_load_lag1`, `habit_momentum_lag1`,
    and `savings_rate_lag1` as features. The Correlation Lens is the
    naïve first step toward this.
