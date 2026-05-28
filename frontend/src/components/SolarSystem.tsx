/**
 * The animated solar system at the heart of MyBubble.
 *
 * 4 active planets orbit the inner ring; 3 dormant planets orbit the outer
 * ring. Each planet has its own constant angular velocity (active planets
 * slightly faster). A single requestAnimationFrame loop ticks the time and
 * we compute the orbital position with classic cos/sin trig.
 *
 * Click handlers:
 *   - sun  -> onSun()
 *   - any planet -> onPlanet(planet)
 *
 * Click areas are extended via an invisible expanded SVG circle so the
 * planets feel hittable at any size.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlanetSlot } from "../lib/types";

interface Props {
  planets: PlanetSlot[];
  onSun: () => void;
  onPlanet: (p: PlanetSlot) => void;
  selectedId?: string | null;
  ownerName: string;
  reducedMotion?: boolean;
}

export function SolarSystem({
  planets, onSun, onPlanet, selectedId, ownerName, reducedMotion,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 800 });
  const [t, setT] = useState(0);

  useEffect(() => {
    function measure() {
      if (!wrapRef.current) return;
      const r = wrapRef.current.getBoundingClientRect();
      setSize({ w: r.width, h: r.height });
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((x) => x + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion]);

  const center = { x: size.w / 2, y: size.h / 2 };
  const minDim = Math.min(size.w, size.h);
  const innerR = Math.max(110, minDim * 0.22);
  const outerR = Math.max(180, minDim * 0.36);
  const sunR = Math.max(48, minDim * 0.075);

  const active = useMemo(() => planets.filter((p) => p.is_active), [planets]);
  const dormant = useMemo(() => planets.filter((p) => !p.is_active), [planets]);

  // Each planet gets a position index inside its ring and a slow angular
  // velocity. We hash the planet id to a base phase so order is stable.
  const placed = useMemo(() => {
    function hash(s: string): number {
      let h = 0;
      for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0;
      return Math.abs(h);
    }
    const out: Array<{
      p: PlanetSlot;
      cx: number;
      cy: number;
      r: number;
      ring: "inner" | "outer";
    }> = [];
    active.forEach((p, i) => {
      const phaseBase = (hash(p._id) % 360) * (Math.PI / 180);
      const speed = 0.08;             // rad/sec
      const angle = phaseBase + (i * (Math.PI * 2)) / active.length + t * speed;
      out.push({
        p,
        cx: center.x + Math.cos(angle) * innerR,
        cy: center.y + Math.sin(angle) * innerR,
        r: Math.max(22, minDim * 0.034),
        ring: "inner",
      });
    });
    dormant.forEach((p, i) => {
      const phaseBase = (hash(p._id) % 360) * (Math.PI / 180);
      const speed = 0.035;
      const angle = phaseBase + (i * (Math.PI * 2)) / dormant.length + t * speed;
      out.push({
        p,
        cx: center.x + Math.cos(angle) * outerR,
        cy: center.y + Math.sin(angle) * outerR,
        r: Math.max(15, minDim * 0.025),
        ring: "outer",
      });
    });
    return out;
  }, [active, dormant, t, center.x, center.y, innerR, outerR, minDim]);

  return (
    <div ref={wrapRef} className="relative w-full h-full select-none">
      {/* Orbit rings */}
      <div
        className="orbit-ring"
        style={{
          width: innerR * 2, height: innerR * 2,
          left: center.x - innerR, top: center.y - innerR,
        }}
      />
      <div
        className="orbit-ring"
        style={{
          width: outerR * 2, height: outerR * 2,
          left: center.x - outerR, top: center.y - outerR,
          opacity: 0.45,
        }}
      />

      {/* Sun */}
      <button
        onClick={onSun}
        className="absolute sun-core rounded-full grid place-items-center text-ink-950 font-bold focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
        style={{
          width: sunR * 2,
          height: sunR * 2,
          left: center.x - sunR,
          top: center.y - sunR,
        }}
        title="Open identity panel"
      >
        <span
          className="text-[12px] tracking-widest uppercase opacity-80"
          style={{ textShadow: "0 1px 2px rgba(0,0,0,0.4)" }}
        >
          {ownerName}
        </span>
      </button>

      {/* Planets */}
      {placed.map(({ p, cx, cy, r, ring }) => {
        const isSelected = selectedId === p._id;
        return (
          <button
            key={p._id}
            onClick={() => onPlanet(p)}
            className={`absolute rounded-full grid place-items-center focus:outline-none focus-visible:ring-4 focus-visible:ring-white/30 transition-transform ${
              ring === "inner" ? "planet-active" : "planet-dormant"
            }`}
            style={{
              left: cx - r,
              top: cy - r,
              width: r * 2,
              height: r * 2,
              background: `radial-gradient(circle at 35% 30%, ${shade(p.color, 30)}, ${p.color} 55%, ${shade(p.color, -30)} 100%)`,
              color: p.color,
              transform: isSelected ? "scale(1.15)" : undefined,
              zIndex: isSelected ? 30 : 20,
            }}
            title={p.title}
          >
            {/* Tag */}
            <span
              className="absolute whitespace-nowrap text-[11px] font-semibold tracking-wide"
              style={{
                bottom: -22,
                color: ring === "inner" ? "#fff" : "rgba(255,255,255,0.55)",
                textShadow: "0 1px 2px rgba(0,0,0,0.6)",
              }}
            >
              {p.title}
            </span>
            {p.pinned && (
              <span
                className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-300 border border-ink-950"
                title="Pinned"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

function shade(hex: string, delta: number): string {
  const m = hex.replace("#", "");
  const num = parseInt(m.length === 3 ? m.split("").map((c) => c + c).join("") : m, 16);
  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;
  r = Math.max(0, Math.min(255, r + delta));
  g = Math.max(0, Math.min(255, g + delta));
  b = Math.max(0, Math.min(255, b + delta));
  return `rgb(${r},${g},${b})`;
}
