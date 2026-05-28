import { motion } from "framer-motion";
import { ArrowRight, Eye, ShieldCheck, Sparkles } from "lucide-react";

export function Landing({ go }: { go: (r: string) => void }) {
  return (
    <div className="min-h-full relative overflow-hidden">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--app-bg)" }} />
      <header className="max-w-6xl mx-auto flex items-center justify-between p-6">
        <div className="flex items-center gap-2">
          <Logo />
          <span className="font-display font-extrabold tracking-tight text-lg">MyBubble</span>
        </div>
        <nav className="flex items-center gap-2">
          <button
            onClick={() => go("pricing")}
            className="px-3 py-2 text-sm text-ink-200 hover:text-white"
          >
            Pricing
          </button>
          <button
            onClick={() => go("login")}
            className="px-4 py-2 text-sm rounded-full bg-white text-ink-950 font-semibold hover:bg-ink-100 transition"
          >
            Sign in
          </button>
        </nav>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-10 pb-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-3xl mx-auto"
        >
          <span className="pill" style={{ background: "var(--c-primary-soft)", color: "var(--c-primary)" }}>
            <Sparkles size={12} /> Private by default
          </span>
          <h1 className="mt-6 text-5xl sm:text-6xl font-display font-extrabold tracking-tight leading-[1.05]">
            You are the <span style={{ color: "var(--c-primary)" }}>sun</span>.
            <br />
            Four glowing planets are <em>what matters now</em>.
          </h1>
          <p className="mt-6 text-lg text-ink-300 max-w-2xl mx-auto">
            MyBubble is a personal operating system shaped like a solar
            system. Identity at the centre, four active focuses orbiting
            close, three dormant spaces waiting for their moment.
          </p>
          <div className="mt-10 flex items-center justify-center gap-3">
            <button
              onClick={() => go("login")}
              className="group inline-flex items-center gap-2 px-6 py-3 rounded-full text-ink-950 font-semibold transition hover:scale-[1.02]"
              style={{ background: "var(--c-primary)", boxShadow: "0 12px 50px -10px var(--c-primary-glow)" }}
            >
              Enter a system
              <ArrowRight size={16} className="group-hover:translate-x-0.5 transition" />
            </button>
            <button
              onClick={() => go("pricing")}
              className="px-6 py-3 rounded-full hairline text-ink-100 hover:bg-white/5"
            >
              See plans
            </button>
          </div>
        </motion.div>

        {/* Mini animated solar diagram */}
        <div className="mt-16 grid place-items-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.4, ease: "easeOut" }}
            className="relative w-[340px] h-[340px] sm:w-[420px] sm:h-[420px]"
          >
            {/* Orbit rings */}
            {[1, 2].map((r) => (
              <div
                key={r}
                className="orbit-ring"
                style={{
                  width: r === 1 ? 220 : 360,
                  height: r === 1 ? 220 : 360,
                  left: "50%", top: "50%",
                  transform: "translate(-50%, -50%)",
                  opacity: r === 1 ? 0.5 : 0.25,
                }}
              />
            ))}
            <div
              className="absolute sun-core rounded-full"
              style={{
                width: 110, height: 110,
                left: "50%", top: "50%", transform: "translate(-50%, -50%)",
              }}
            />
            {[
              { x: 90,  y: 0,   color: "#22d3ee", label: "Body" },
              { x: 0,   y: 90,  color: "#a78bfa", label: "Rituals" },
              { x: -90, y: 0,   color: "#fbbf24", label: "Capital" },
              { x: 0,   y: -90, color: "#34d399", label: "Learning" },
            ].map((p) => (
              <motion.div
                key={p.label}
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="absolute w-9 h-9 rounded-full grid place-items-center"
                style={{
                  left: `calc(50% + ${p.x}px - 18px)`,
                  top: `calc(50% + ${p.y}px - 18px)`,
                  background: `radial-gradient(circle at 35% 30%, ${p.color}, ${p.color}aa)`,
                  boxShadow: `0 0 20px ${p.color}99`,
                }}
              >
                <span className="absolute top-10 text-[10px] text-ink-300 whitespace-nowrap">
                  {p.label}
                </span>
              </motion.div>
            ))}
            {[
              { x: 160, y: 60, color: "#f472b6" },
              { x: -140, y: 90, color: "#f97316" },
              { x: -40, y: -160, color: "#94a3b8" },
            ].map((p, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0 }} animate={{ opacity: 0.45 }}
                transition={{ delay: 0.6, duration: 0.8 }}
                className="absolute w-6 h-6 rounded-full planet-dormant"
                style={{
                  left: `calc(50% + ${p.x}px - 12px)`,
                  top: `calc(50% + ${p.y}px - 12px)`,
                  background: p.color,
                }}
              />
            ))}
          </motion.div>
        </div>

        {/* Feature row */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: <Sparkles />, title: "Four active, three reserved",
              copy: "The system enforces focus: four planets in the spotlight, three quietly orbiting for future you.",
            },
            {
              icon: <Eye />, title: "Invite-only visiting",
              copy: "No public discovery. Sharing your system means generating a unique code with the access you want.",
            },
            {
              icon: <ShieldCheck />, title: "Private by default",
              copy: "Every object is yours alone until you grant access. Revoke any time. The default is silence.",
            },
          ].map((c) => (
            <div key={c.title} className="glass rounded-2xl p-5">
              <span style={{ color: "var(--c-primary)" }}>{c.icon}</span>
              <h3 className="mt-3 font-semibold">{c.title}</h3>
              <p className="mt-1 text-sm text-ink-300 leading-relaxed">{c.copy}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 64 64">
      <defs>
        <radialGradient id="ll" cx="0.4" cy="0.4">
          <stop offset="0%" stopColor="hsl(var(--hue) 100% 80%)" />
          <stop offset="100%" stopColor="hsl(var(--hue) 95% 50%)" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="14" fill="url(#ll)" />
      <circle cx="32" cy="32" r="24" stroke="rgba(255,255,255,0.25)" fill="none" />
      <circle cx="32" cy="32" r="30" stroke="rgba(255,255,255,0.1)" fill="none" />
      <circle cx="50" cy="32" r="3" fill="#22d3ee" />
      <circle cx="32" cy="14" r="3" fill="#34d399" />
      <circle cx="14" cy="32" r="3" fill="#fbbf24" />
    </svg>
  );
}
