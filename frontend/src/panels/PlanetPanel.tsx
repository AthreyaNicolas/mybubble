import { useState } from "react";
import { Lock, Pin, RotateCw, Unlock } from "lucide-react";
import type { FocusScore, PlanetSlot } from "../lib/types";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import { FitnessModule } from "./modules/FitnessModule";
import { HabitsModule } from "./modules/HabitsModule";
import { FinanceModule } from "./modules/FinanceModule";
import { StudyModule } from "./modules/StudyModule";
import { GenericModule } from "./modules/GenericModule";

interface Props {
  planet: PlanetSlot;
  score?: FocusScore;
  readOnly?: boolean;
  onMutate: () => void;
}

export function PlanetPanel({ planet, score, readOnly, onMutate }: Props) {
  const { session } = useAuth();
  const [updating, setUpdating] = useState(false);

  async function togglePin() {
    if (!session || readOnly) return;
    setUpdating(true);
    try {
      await api.updatePlanet(session.token, planet._id, { pinned: !planet.pinned });
      onMutate();
    } finally { setUpdating(false); }
  }

  return (
    <div className="space-y-5">
      {/* Status block */}
      <header className="hairline rounded-xl p-3 flex items-center gap-3">
        <div
          className="w-10 h-10 rounded-full"
          style={{
            background: `radial-gradient(circle at 35% 30%, ${planet.color}, ${planet.color}80)`,
            boxShadow: planet.is_active ? `0 0 20px ${planet.color}66` : "none",
            opacity: planet.is_active ? 1 : 0.5,
          }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest">
            <span className={planet.is_active ? "text-white" : "text-ink-400"}>
              {planet.is_active ? "active" : "dormant"}
            </span>
            <span className="text-ink-500">·</span>
            <span className="text-ink-400 capitalize">{planet.module_type.replace("_", " ")}</span>
          </div>
          <div className="text-sm text-ink-300 truncate">
            {planet.description || (planet.is_active ? "Currently in your focus rotation." : "Reserved for future focus.")}
          </div>
        </div>
        {planet.is_active && !readOnly && (
          <button
            onClick={togglePin}
            disabled={updating}
            title={planet.pinned ? "Unpin" : "Pin"}
            className={`p-2 rounded-lg ${planet.pinned ? "bg-amber-300/15 text-amber-300" : "hairline text-ink-300 hover:bg-white/5"}`}
          >
            <Pin size={14} />
          </button>
        )}
      </header>

      {/* Focus score & rationale */}
      {score && (
        <div className="hairline rounded-xl p-3">
          <div className="flex items-center justify-between">
            <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">
              Focus score
            </div>
            <div className="text-[10px] text-ink-400">
              momentum{" "}
              <span className={score.momentum > 0 ? "text-emerald-400" : score.momentum < 0 ? "text-rose-400" : "text-ink-300"}>
                {score.momentum >= 0 ? "+" : ""}{score.momentum.toFixed(2)}
              </span>
            </div>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <div className="font-mono text-3xl font-bold tabular-nums" style={{ color: planet.color }}>
              {Math.round(score.score)}
            </div>
            <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${score.score}%`, background: planet.color }} />
            </div>
          </div>
          <div className="mt-2 text-xs text-ink-300">{score.rationale}</div>
        </div>
      )}

      {/* Cooldown */}
      {planet.locked_until && (
        <div className="hairline rounded-xl p-2 flex items-center gap-2 text-xs">
          {planet.is_active ? <Unlock size={12} /> : <Lock size={12} />}
          <span className="text-ink-300">
            {planet.is_active ? "Just activated" : "Locked"} until{" "}
            <span className="font-mono text-ink-100">{planet.locked_until}</span>
          </span>
        </div>
      )}

      {/* Module renderer */}
      <ModuleRenderer planet={planet} readOnly={readOnly} onMutate={onMutate} />
    </div>
  );
}

function ModuleRenderer({
  planet, readOnly, onMutate,
}: {
  planet: PlanetSlot; readOnly?: boolean; onMutate: () => void;
}) {
  const shared = { planetId: planet._id, color: planet.color, onMutate, readOnly };
  if (!planet.is_active) {
    return (
      <GenericModule
        title={planet.title}
        isDormant
        color={planet.color}
        lockedUntil={planet.locked_until}
      />
    );
  }
  switch (planet.module_type) {
    case "fitness": return <FitnessModule {...shared} />;
    case "habits": return <HabitsModule {...shared} />;
    case "finance": return <FinanceModule {...shared} />;
    case "study": return <StudyModule {...shared} />;
    default:
      return (
        <GenericModule title={planet.title} color={planet.color} />
      );
  }
}
