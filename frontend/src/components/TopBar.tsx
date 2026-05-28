import { LogOut, Sparkles, Tag } from "lucide-react";
import { useAuth } from "../lib/auth";

interface Props {
  goPricing: () => void;
  throughline?: number;
}

export function TopBar({ goPricing, throughline }: Props) {
  const { session, logout } = useAuth();
  if (!session) return null;
  return (
    <header className="px-6 py-3 flex items-center gap-4 border-b border-white/5 bg-ink-900/60 backdrop-blur-sm sticky top-0 z-30">
      <div className="flex items-center gap-2">
        <svg width="22" height="22" viewBox="0 0 64 64">
          <defs>
            <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill="url(#lg)" />
        </svg>
        <span className="font-display font-extrabold tracking-tight">
          Throughline
        </span>
      </div>

      {typeof throughline === "number" && (
        <div className="hidden md:flex items-center gap-2 ml-2 pl-4 border-l border-white/5">
          <Sparkles size={14} className="text-habit" />
          <span className="text-xs uppercase tracking-widest text-ink-400">
            Throughline
          </span>
          <span className="font-mono text-lg font-bold tabular-nums">
            {throughline.toFixed(0)}
          </span>
        </div>
      )}

      <div className="flex-1" />

      <button
        onClick={goPricing}
        className="hidden sm:inline-flex items-center gap-1.5 text-xs text-ink-200 hover:text-white"
      >
        <Tag size={14} />
        <span className="pill bg-habit/15 text-habit">
          {session.tenant.plan}
        </span>
      </button>
      <div className="flex items-center gap-2 pl-2">
        <img
          src={session.user.avatar}
          className="w-8 h-8 rounded-full bg-ink-700"
        />
        <div className="hidden sm:block leading-tight">
          <div className="text-sm font-semibold">{session.user.name}</div>
          <div className="text-[11px] text-ink-400">{session.tenant.name}</div>
        </div>
        <button
          onClick={logout}
          className="ml-2 p-2 rounded-lg hover:bg-white/5 text-ink-300"
          title="Sign out"
        >
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}
