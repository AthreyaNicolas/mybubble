import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeftRight, Pin, Sparkles } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import type { PlanetSlot, ReviewResponse } from "../lib/types";

interface Props {
  planets: PlanetSlot[];
  onMutate: () => void;
}

export function ReviewPanel({ planets, onMutate }: Props) {
  const { session } = useAuth();
  const [data, setData] = useState<ReviewResponse | null>(null);
  const [busy, setBusy] = useState(false);

  async function reload() {
    if (!session) return;
    setData(await api.review(session.token));
  }
  useEffect(() => { reload(); }, [session]);

  if (!data) return <div className="text-sm text-ink-400">Reviewing…</div>;

  const byId = Object.fromEntries(planets.map((p) => [p._id, p]));

  async function applySwap(dormantId: string, activeId: string) {
    if (!session) return;
    setBusy(true);
    try {
      await api.swapPlanets(session.token, dormantId, activeId);
      await reload();
      onMutate();
    } finally { setBusy(false); }
  }

  async function applyPin(planetId: string, current: boolean) {
    if (!session) return;
    setBusy(true);
    try {
      await api.updatePlanet(session.token, planetId, { pinned: !current });
      await reload();
      onMutate();
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      <motion.div
        initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
        className="hairline rounded-2xl p-4 flex items-start gap-3"
      >
        <Sparkles className="shrink-0 mt-0.5" style={{ color: "var(--c-primary)" }} />
        <div className="text-sm leading-relaxed">{data.headline}</div>
      </motion.div>

      {/* Focus score table */}
      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">
          Active planet focus
        </div>
        <div className="space-y-2">
          {data.scores
            .sort((a, b) => a.score - b.score)
            .map((s) => {
              const p = byId[s.planet_id];
              if (!p) return null;
              return (
                <div key={s.planet_id} className="hairline rounded-xl p-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ background: p.color }}
                    />
                    <span className="font-semibold text-sm">{p.title}</span>
                    <span className="ml-auto font-mono text-lg font-bold tabular-nums" style={{ color: p.color }}>
                      {Math.round(s.score)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${s.score}%`, background: p.color }}
                    />
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[11px] text-ink-400">
                    <span className={s.momentum > 0 ? "text-emerald-400" : s.momentum < 0 ? "text-rose-400" : "text-ink-300"}>
                      {s.momentum >= 0 ? "↑" : "↓"} momentum {s.momentum >= 0 ? "+" : ""}{s.momentum.toFixed(2)}
                    </span>
                    {s.last_active && (
                      <span>· last active {s.last_active}</span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] text-ink-300">{s.rationale}</div>
                </div>
              );
            })}
        </div>
      </section>

      {/* Suggestions */}
      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">
          Suggestions
        </div>
        {data.suggestions.length === 0 && (
          <div className="hairline rounded-xl p-3 text-sm text-ink-300">
            Steady — no rotations needed this week.
          </div>
        )}
        <div className="space-y-2">
          {data.suggestions.map((sug, i) => {
            const main = byId[sug.planet_id];
            const other = sug.other_planet_id ? byId[sug.other_planet_id] : undefined;
            if (!main) return null;
            return (
              <div key={i} className="hairline rounded-xl p-3">
                <div className="text-xs text-ink-300 leading-relaxed">{sug.reason}</div>
                {sug.kind === "swap" && other && (
                  <button
                    onClick={() => applySwap(other._id, main._id)}
                    disabled={busy}
                    className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-bold text-ink-950 disabled:opacity-60"
                    style={{ background: other.color }}
                  >
                    <ArrowLeftRight size={14} />
                    Swap {main.title} → {other.title}
                  </button>
                )}
                {sug.kind === "pin" && (
                  <button
                    onClick={() => applyPin(main._id, main.pinned)}
                    disabled={busy}
                    className="mt-3 w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-bold"
                    style={{ background: "var(--c-primary-soft)", color: "var(--c-primary)" }}
                  >
                    <Pin size={14} />
                    {main.pinned ? "Unpin" : "Pin"} {main.title}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
