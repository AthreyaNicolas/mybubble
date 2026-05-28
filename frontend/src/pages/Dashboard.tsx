import { useCallback, useEffect, useState } from "react";
import {
  Bell, Eye, LogOut, ShieldCheck, Sparkles, Tag, ZapOff,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import { api } from "../lib/api";
import type { Notification, PlanetSlot, ReviewResponse } from "../lib/types";
import { SolarSystem } from "../components/SolarSystem";
import { Drawer } from "../components/Drawer";
import { SunPanel } from "../panels/SunPanel";
import { PlanetPanel } from "../panels/PlanetPanel";
import { InvitesPanel } from "../panels/InvitesPanel";
import { ReviewPanel } from "../panels/ReviewPanel";
import { NotificationsPanel } from "../panels/NotificationsPanel";

interface Props {
  go: (r: string) => void;
  goVisit: (ownerId: string) => void;
}

type Drawer =
  | { kind: "sun" }
  | { kind: "planet"; planet: PlanetSlot }
  | { kind: "invites" }
  | { kind: "review" }
  | { kind: "notifications" }
  | null;

export function Dashboard({ go, goVisit }: Props) {
  const { session, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [planets, setPlanets] = useState<PlanetSlot[]>([]);
  const [review, setReview] = useState<ReviewResponse | null>(null);
  const [notifs, setNotifs] = useState<Notification[]>([]);
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!session) return;
    api.planets(session.token).then(setPlanets);
    api.review(session.token).then(setReview).catch(() => {});
    api.notifications(session.token).then(setNotifs).catch(() => {});
    // Re-apply user's own theme (in case we just came back from a visit).
    api.sun(session.token).then((s) => setTheme(s.theme)).catch(() => {});
  }, [session, tick]);

  if (!session) return null;

  const unread = notifs.filter((n) => !n.read_at).length;
  const focusById = Object.fromEntries((review?.scores ?? []).map((s) => [s.planet_id, s]));

  // Refresh drawer's planet if it's stale after a mutation
  const drawerPlanet =
    drawer?.kind === "planet"
      ? planets.find((p) => p._id === drawer.planet._id) ?? drawer.planet
      : null;

  return (
    <div className="h-full w-full flex flex-col relative">
      {/* Top utility bar */}
      <header className="px-4 py-2.5 flex items-center gap-3 border-b border-white/5 bg-black/20 backdrop-blur-sm sticky top-0 z-30">
        <button
          onClick={() => setDrawer({ kind: "sun" })}
          className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/5"
        >
          <span
            className="w-5 h-5 rounded-full"
            style={{
              background: `radial-gradient(circle at 35% 35%, hsl(${theme.hue} 100% 75%), hsl(${theme.hue} 100% 50%))`,
              boxShadow: `0 0 12px hsl(${theme.hue} 95% 60% / 0.55)`,
            }}
          />
          <span className="font-display font-extrabold tracking-tight">MyBubble</span>
        </button>

        <div className="flex-1" />

        {review && (
          <button
            onClick={() => setDrawer({ kind: "review" })}
            className="hidden md:inline-flex items-center gap-2 px-2.5 py-1 rounded-full hairline text-xs hover:bg-white/5"
            title="Open review"
          >
            <Sparkles size={12} style={{ color: "var(--c-primary)" }} />
            <span className="text-ink-300 truncate max-w-[280px]">{review.headline}</span>
          </button>
        )}

        <button
          onClick={() => setDrawer({ kind: "invites" })}
          className="p-2 rounded-lg hover:bg-white/5 text-ink-200"
          title="Invites & visiting"
        >
          <ShieldCheck size={16} />
        </button>

        <button
          onClick={() => setDrawer({ kind: "notifications" })}
          className="relative p-2 rounded-lg hover:bg-white/5 text-ink-200"
          title="Notifications"
        >
          <Bell size={16} />
          {unread > 0 && (
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full"
                  style={{ background: "var(--c-primary)" }} />
          )}
        </button>

        <button
          onClick={() => go("pricing")}
          className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded-full hairline text-[11px] hover:bg-white/5"
        >
          <Tag size={12} /> {session.tenant.plan}
        </button>

        <div className="flex items-center gap-2 pl-2 border-l border-white/5">
          <img
            src={session.user.avatar}
            className="w-7 h-7 rounded-full bg-ink-700"
            alt={session.user.name}
          />
          <button
            onClick={logout}
            className="p-2 rounded-lg hover:bg-white/5 text-ink-300"
            title="Sign out"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {/* Solar system canvas */}
      <main className="flex-1 relative">
        <SolarSystem
          planets={planets}
          onSun={() => setDrawer({ kind: "sun" })}
          onPlanet={(p) => setDrawer({ kind: "planet", planet: p })}
          selectedId={drawerPlanet?._id ?? null}
          ownerName={session.user.name.split(" ")[0]}
          reducedMotion={reducedMotion}
        />

        {/* Floating control dock */}
        <div className="absolute left-1/2 bottom-6 -translate-x-1/2 glass rounded-full px-3 py-2 flex items-center gap-2 text-xs">
          <button
            onClick={() => setReducedMotion((v) => !v)}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${
              reducedMotion ? "bg-white/10" : "hover:bg-white/5"
            } text-ink-200`}
            title="Reduced motion"
          >
            <ZapOff size={12} />
            <span>{reducedMotion ? "Motion off" : "Motion on"}</span>
          </button>
          <span className="w-px h-4 bg-white/10" />
          <button
            onClick={() => setDrawer({ kind: "review" })}
            className="flex items-center gap-1.5 px-2 py-1 rounded-full hover:bg-white/5 text-ink-200"
          >
            <Sparkles size={12} style={{ color: "var(--c-primary)" }} />
            <span>Weekly review</span>
          </button>
          <span className="w-px h-4 bg-white/10" />
          <button
            onClick={() => setDrawer({ kind: "invites" })}
            className="flex items-center gap-1.5 px-2 py-1 rounded-full hover:bg-white/5 text-ink-200"
          >
            <Eye size={12} />
            <span>Visit / invite</span>
          </button>
        </div>
      </main>

      {/* Drawers */}
      <Drawer
        open={drawer?.kind === "sun"}
        onClose={() => setDrawer(null)}
        title="Identity"
        subtitle="The sun is what your system orbits around"
        topAccent="var(--c-primary)"
      >
        <SunPanel onOpenInvites={() => setDrawer({ kind: "invites" })} />
      </Drawer>

      <Drawer
        open={drawer?.kind === "planet"}
        onClose={() => setDrawer(null)}
        title={drawerPlanet?.title}
        subtitle={
          drawerPlanet
            ? `${drawerPlanet.is_active ? "Active" : "Dormant"} · ${drawerPlanet.module_type.replace("_", " ")}`
            : undefined
        }
        topAccent={drawerPlanet?.color}
        width={500}
      >
        {drawerPlanet && (
          <PlanetPanel
            planet={drawerPlanet}
            score={focusById[drawerPlanet._id]}
            onMutate={refresh}
          />
        )}
      </Drawer>

      <Drawer
        open={drawer?.kind === "invites"}
        onClose={() => setDrawer(null)}
        title="Invitations & visiting"
        subtitle="Your system is private. Codes are the only way in."
        topAccent="var(--c-primary)"
      >
        <InvitesPanel planets={planets} onVisit={goVisit} />
      </Drawer>

      <Drawer
        open={drawer?.kind === "review"}
        onClose={() => setDrawer(null)}
        title="Weekly review"
        subtitle="Rebalance four pillars without losing the rest"
        topAccent="var(--c-primary)"
      >
        <ReviewPanel planets={planets} onMutate={refresh} />
      </Drawer>

      <Drawer
        open={drawer?.kind === "notifications"}
        onClose={() => setDrawer(null)}
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread` : "All caught up"}
        topAccent="var(--c-primary)"
        width={420}
      >
        <NotificationsPanel
          notifications={notifs}
          onRead={refresh}
          onNavigate={(link) => {
            if (link === "/review") setDrawer({ kind: "review" });
            else if (link === "/access") setDrawer({ kind: "invites" });
          }}
        />
      </Drawer>
    </div>
  );
}
