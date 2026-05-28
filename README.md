# MyBubble

> A private, identity-centered personal OS shaped like a solar system.

You are the **sun**. Four glowing planets are what matters now. Three dormant
planets orbit further out, reserved for future focus. Other people can only
enter your system through a unique invite code you generate and can revoke.

![MyBubble](https://img.shields.io/badge/status-prototype-blueviolet)
![Stack](https://img.shields.io/badge/stack-React%20%7C%20FastAPI-22d3ee)

---

## Quick Start

Prereqs: **Python 3.11+** and **Node.js 18+** on PATH.

```bash
# Clone
git clone https://github.com/<you>/mybubble.git
cd mybubble

# Backend — terminal 1
cd backend
python -m venv .venv
# Windows:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend — terminal 2
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** and click *Ada Vance* on the login screen
— she's seeded with 90 days of data so every planet, the review engine,
and the cross-domain insights light up immediately.

---

## What's interesting about it

- **Solar-system home screen** — sun at the centre, 4 active planets glowing
  in an inner ring, 3 dormant planets muted in an outer ring. Live
  `requestAnimationFrame` orbits with `reduced motion` toggle.
- **Live themable** — the sun panel's hue slider re-skins the whole UI in
  real time through CSS custom properties.
- **Pluggable planet modules** — fitness, habits, finance, study renderers
  share a common drawer shell. Adding a new module type is a single switch
  arm in `PlanetPanel.tsx`.
- **Algorithmic core** — TRIMP/ACWR (training load sweet-spot), EWMA habit
  momentum + log-saturated streak bonus, 14-day rolling savings rate +
  Shannon entropy, focus-weighted study mastery with a forgetting-curve
  retention factor, geometric-mean composite that punishes neglect of any
  pillar, Pearson r for cross-planet correlations.
- **Weekly review engine** — focus scores per active planet with
  +/− momentum, plain-language rationale, and one-click swap/pin
  suggestions ("'Capital' is stalling — consider rotating 'Bonds' into
  the active set"). 14-day cooldown after a swap prevents thrash.
- **Invite-only visiting** — generate codes scoped to sun-only / selected
  planets / full-system, with expiry, max redemptions, and optional
  owner approval. Visitor mode shows a "VISITING ALEX" banner, applies
  the owner's theme, and presents every planet read-only. All grants
  revocable; revocation cascades.
- **Multi-tenant from day one** — every document is scoped by
  `user_id` (and `tenant_id` for billing). Plan gates baked in
  (free plan caps 3 habits per planet).

## Stack

| Layer    | Choice                                                        |
|----------|---------------------------------------------------------------|
| Frontend | React 18 + TypeScript + Vite + Tailwind + Framer Motion + Recharts + Lucide |
| Backend  | FastAPI + Pydantic v2                                         |
| Database | Mock MongoDB-style in-memory store (swap-in plan documented)  |
| Auth     | Mock Auth0-style bearer-token sessions                        |
| Payments | Mock Stripe-style checkout & subscription docs                |

## Demo users

| Email              | Tenant        | Plan |  Seeded |
|--------------------|---------------|------|---------|
| ada@atlas.studio   | Atlas Studio  | pro  | ✅ 90 days fitness/habits/finance/study |
| remy@atlas.studio  | Atlas Studio  | pro  | empty solar system |
| jules@solo.hq      | Solo HQ       | free | empty solar system |

Ada's seed data is generated from an underlying "discipline" wave so genuine
cross-domain correlations exist for the review/insights engines to surface.

## Project structure

```
mybubble/
  backend/
    requirements.txt
    app/
      main.py              # FastAPI app + CORS + lifespan seeding
      db.py                # MockMongo (24-hex ObjectIds, dict docs, threadsafe)
      models.py            # Pydantic v2 schemas — sun, planet, invitation, ...
      auth.py              # Mock Auth0 — Bearer mock_<user_id>
      scoring.py           # TRIMP/ACWR, EWMA, study mastery, Pearson, focus
      seed.py              # 3 demo users + per-user solar systems + 90d data
      routes/
        auth.py            # /api/auth/{login, me, demo-users}
        sun.py             # /api/sun  (identity + theme + AI prefs)
        planets.py         # /api/planets, swap, pin, cooldown logic
        modules.py         # /api/planets/{id}/{exercise|habits|txns|study}
        invites.py         # /api/invites — generate / redeem / revoke / grants
        visit.py           # /api/visit/{owner_id} — scope-filtered projection
        review.py          # /api/review — focus scores + AI suggestions
        notifications.py   # /api/notifications + mark-read
        billing.py         # /api/billing — mock Stripe-style
        insights.py        # /api/insights — cross-planet Throughline composite
  frontend/
    package.json
    vite.config.ts         # /api proxy -> 127.0.0.1:8000
    src/
      App.tsx              # Tiny state-machine router
      lib/
        api.ts             # Typed fetch client
        auth.tsx           # AuthProvider + useAuth (localStorage token)
        theme.tsx          # ThemeProvider — drives CSS variables app-wide
        types.ts
      components/
        SolarSystem.tsx    # The animated sun + planets canvas
        Drawer.tsx         # Right-side sliding panel
      panels/
        SunPanel.tsx       # Identity + theme controls + AI prefs
        PlanetPanel.tsx    # Status + focus score + module renderer
        InvitesPanel.tsx   # Generate/redeem/revoke codes
        ReviewPanel.tsx    # Weekly review with swap/pin actions
        NotificationsPanel.tsx
        modules/
          FitnessModule.tsx
          HabitsModule.tsx
          FinanceModule.tsx
          StudyModule.tsx
          GenericModule.tsx
      pages/
        Landing.tsx
        Login.tsx
        Pricing.tsx
        Dashboard.tsx      # The main solar dashboard
        Visit.tsx          # Visitor mode shell
```

## How the mocks work (and where to swap in real services)

### Auth0 (mocked)

- `POST /api/auth/login` accepts a seeded email, returns an opaque token
  `mock_<user_id>`. Frontend stores it in `localStorage`, sends as
  `Authorization: Bearer ...`.
- **Swap-in point:** replace the single `current_session` dependency in
  `backend/app/auth.py` with an Auth0 JWT verifier (jose / auth0-python).
  No route code changes.

### MongoDB (mocked)

- `app/db.py` exposes `db.collection("...")` with `insert_one`, `find`,
  `find_one`, `update_one`, `delete_one`, `count`. 24-hex string `_id`s.
- **Swap-in point:** replace `MockCollection` with Motor's
  `AsyncIOMotorCollection`; await call sites. Add indexes on
  `(user_id, planet_id, on)` for the time-series collections.

### Stripe (mocked)

- `POST /api/billing/checkout` flips the tenant plan and writes a
  subscription doc with `renews_on` 30 days out.
- Free plan gate: 3 habits per planet (`routes/modules.py`).
- **Swap-in point:** `stripe.checkout.Session.create` returning a hosted
  URL, plus a webhook route at `/api/billing/webhook` handling
  `checkout.session.completed` and `customer.subscription.updated`.

## Algorithms cheat sheet

| Score | Formula | Why this shape |
|-------|---------|----------------|
| TRIMP | duration × intensity (RPE 1–10) | Standard training-impulse |
| ACWR | EWMA₇/EWMA₂₈ of TRIMP | Sweet spot 0.8–1.3 (sports-medicine norm) |
| Fitness sub-score | gaussian centred at ACWR=1.0 (σ=0.35) × volume factor | Penalises both detraining and spikes |
| Habit momentum | EWMA(α=0.25) of daily completion rate | Robust to single missed days |
| Habit streak bonus | log1p(streak) / log1p(30) | Diminishing returns past 30 days |
| Savings rate | (income − expense) / income, 14-day rolling | Standard rolling cashflow |
| Finance sub-score | 50 + 50·tanh(2·savings) | Saturates either end; 0 saving → 50 |
| Study mastery | focus × duration / 60, summed daily | Self-rated deep work weighting |
| Study sub-score | week-volume × 0.75 + e^(-days_since/τ) × 0.25 | Forgetting-curve-aware |
| Throughline | weighted geometric mean of all sub-scores | Neglect of any pillar drags the whole |
| Cross-planet r | Pearson on daily raw signals | Surface real coupling between domains |
| Expense entropy | Σ −p·log₂(p) over category shares | Diversification of spending |

## Suggested next steps to production

1. **Real Auth0** — swap `current_session` for an Auth0 JWT verifier.
   Add Universal Login from the frontend.
2. **Real MongoDB** — swap `MockCollection` for Motor; await call sites.
3. **Real Stripe** — checkout sessions + signed webhook handler.
4. **Background recompute** — `/api/insights` and `/api/review` recompute
   on every request. Move to a daily materialised view writing to
   `daily_rollups` and serve from cache.
5. **Tenant isolation tests** — fuzz that no endpoint leaks across
   `user_id` or violates an `access_grant` scope.
6. **Onboarding wizard** — `_create_solar_system` in `seed.py` already
   provisions new users; just need the UI flow.
7. **Shared planets v2** — schema is sketched in `models.py`; needs the
   real-time sync layer (CRDTs or a server-events stream).
8. **Calendar sync** — Google Calendar via OAuth, propose time blocks
   from active planets.
9. **3D upgrade** — swap `SolarSystem.tsx` for a React Three Fiber scene
   if you want the metaphor to feel literal.
10. **Mobile shell** — the drawer + solar canvas are already
    touch-friendly; wrap with Capacitor.

## License

This is a prototype — no license assigned yet. Add your preferred
license file before publishing.
