/**
 * Visitor mode — read-only view of another user's solar system.
 * Strong visual cues:
 *  - Top banner declares whose system you are in
 *  - All planets are non-interactive except for the drawer (read-only)
 *  - The user's own theme is *temporarily* applied so the visit feels native.
 */
import { useEffect, useState } from "react";
import { ArrowLeft, Eye } from "lucide-react";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import { api } from "../lib/api";
import type { PlanetSlot, VisitView } from "../lib/types";
import { SolarSystem } from "../components/SolarSystem";
import { Drawer } from "../components/Drawer";
import { PlanetPanel } from "../panels/PlanetPanel";

interface Props {
  ownerId: string;
  goHome: () => void;
}

export function Visit({ ownerId, goHome }: Props) {
  const { session } = useAuth();
  const { setTheme } = useTheme();
  const [view, setView] = useState<VisitView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlanetSlot | null>(null);
  const ownThemeRef = useState<{ hue: number; glow: number; bg: string } | null>(null)[0];

  useEffect(() => {
    if (!session) return;
    api.visit(session.token, ownerId)
      .then((v) => {
        setView(v);
        // Apply owner's theme during visit
        setTheme(v.sun.theme);
      })
      .catch((e: Error) => setErr(e.message));
    // No cleanup theme reset — the dashboard re-applies the visitor's own
    // theme on mount via SunPanel.
  }, [session, ownerId]);

  if (err) {
    return (
      <div className="h-full grid place-items-center text-center px-6">
        <div>
          <div className="text-rose-300 text-lg mb-2">No access</div>
          <p className="text-sm text-ink-300 max-w-md">{err}</p>
          <button onClick={goHome} className="mt-6 px-4 py-2 rounded-full hairline">
            Back to my system
          </button>
        </div>
      </div>
    );
  }
  if (!view || !session) {
    return <div className="h-full grid place-items-center text-ink-400">Visiting…</div>;
  }

  return (
    <div className="h-full w-full flex flex-col">
      <header className="px-4 py-2.5 flex items-center gap-3 border-b border-white/5 bg-black/20 backdrop-blur-sm relative">
        <button onClick={goHome} className="flex items-center gap-1.5 text-sm text-ink-200 hover:text-white">
          <ArrowLeft size={14} /> My system
        </button>
        <div className="flex-1" />
        <div className="flex items-center gap-2 pill bg-amber-300/15 text-amber-300">
          <Eye size={12} />
          Visiting {view.owner_name}
        </div>
        <span className="text-[11px] text-ink-400 hidden md:inline">
          {view.access_level.replace(/_/g, " ")}
        </span>
        <img src={view.owner_avatar} className="w-7 h-7 rounded-full bg-ink-700" alt={view.owner_name} />
      </header>

      <main className="flex-1 relative">
        <SolarSystem
          planets={view.planets}
          onSun={() => setSelected(null)}
          onPlanet={(p) => setSelected(p)}
          selectedId={selected?._id ?? null}
          ownerName={view.owner_name.split(" ")[0]}
        />
        <div className="absolute left-1/2 bottom-6 -translate-x-1/2 glass rounded-full px-4 py-2 text-xs text-ink-300 inline-flex items-center gap-2">
          <Eye size={12} className="text-amber-300" />
          Read-only · {view.planets.length} of 7 planets visible
        </div>
      </main>

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.title}
        subtitle={
          selected ? `${selected.is_active ? "Active" : "Dormant"} · ${selected.module_type.replace("_", " ")}` : undefined
        }
        topAccent={selected?.color}
        width={500}
      >
        {selected && <PlanetPanel planet={selected} readOnly onMutate={() => {}} />}
      </Drawer>
    </div>
  );
}
