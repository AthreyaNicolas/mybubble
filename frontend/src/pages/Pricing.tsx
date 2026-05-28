import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Check } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Plan, PlanInfo } from "../lib/types";

export function Pricing({ go }: { go: (r: string) => void }) {
  const { session, refresh } = useAuth();
  const [plans, setPlans] = useState<Record<string, PlanInfo>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => { api.plans().then(setPlans); }, []);

  async function checkout(plan: Plan) {
    if (!session) {
      go("login");
      return;
    }
    setBusy(plan);
    try {
      await api.checkout(session.token, plan);
      await refresh();
      go("dashboard");
    } finally { setBusy(null); }
  }

  return (
    <div className="min-h-full relative">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--app-bg)" }} />
      <header className="max-w-6xl mx-auto p-6">
        <button onClick={() => go(session ? "dashboard" : "landing")} className="flex items-center gap-2 text-sm text-ink-300 hover:text-white">
          <ArrowLeft size={16} /> Back
        </button>
      </header>
      <main className="max-w-6xl mx-auto px-6 pt-8 pb-20">
        <div className="text-center max-w-2xl mx-auto">
          <h1 className="text-4xl md:text-5xl font-display font-extrabold tracking-tight">Plans</h1>
          <p className="mt-3 text-ink-300">Mock-Stripe checkout flips your tenant plan instantly.</p>
        </div>

        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {(["free", "pro", "studio"] as Plan[]).map((key, i) => {
            const p = plans[key];
            if (!p) return null;
            const current = session?.tenant.plan === key;
            const featured = key === "pro";
            return (
              <motion.div
                key={key}
                initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 * i }}
                className="glass rounded-2xl p-6 relative"
                style={featured ? { boxShadow: "0 0 30px -5px var(--c-primary-glow)" } : undefined}
              >
                {featured && (
                  <div className="absolute -top-3 left-6 pill" style={{ background: "var(--c-primary)", color: "#06070f" }}>
                    Most popular
                  </div>
                )}
                <h3 className="text-lg font-semibold">{p.name}</h3>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-4xl font-display font-extrabold">${p.price_monthly}</span>
                  <span className="text-sm text-ink-400">/mo</span>
                </div>
                <p className="mt-2 text-sm text-ink-300">{p.tagline}</p>
                <ul className="mt-5 space-y-2 text-sm">
                  {p.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <Check size={16} className="shrink-0 mt-0.5" style={{ color: "var(--c-primary)" }} />
                      <span className="text-ink-200">{perk}</span>
                    </li>
                  ))}
                </ul>
                <button
                  disabled={busy === key || current}
                  onClick={() => checkout(key)}
                  className={`mt-6 w-full py-2.5 rounded-xl font-semibold transition disabled:opacity-60 ${
                    featured ? "text-ink-950 hover:scale-[1.01]" : "hairline hover:bg-white/5"
                  }`}
                  style={featured ? { background: "var(--c-primary)" } : undefined}
                >
                  {current ? "Current plan" : busy === key ? "Processing…" : key === "free" ? "Switch to Free" : `Upgrade to ${p.name}`}
                </button>
              </motion.div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
