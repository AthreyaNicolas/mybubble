import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bike, Dumbbell, Flame, Footprints, Plus, Snowflake, Trash2, Waves, Wind } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import type { ExerciseEntry, ExerciseKind } from "../../lib/types";

const KINDS: { id: ExerciseKind; label: string; icon: JSX.Element }[] = [
  { id: "run", label: "Run", icon: <Footprints size={14} /> },
  { id: "lift", label: "Lift", icon: <Dumbbell size={14} /> },
  { id: "ride", label: "Ride", icon: <Bike size={14} /> },
  { id: "swim", label: "Swim", icon: <Waves size={14} /> },
  { id: "yoga", label: "Yoga", icon: <Wind size={14} /> },
  { id: "hiit", label: "HIIT", icon: <Flame size={14} /> },
  { id: "walk", label: "Walk", icon: <Snowflake size={14} /> },
];

export function FitnessModule({
  planetId, color, onMutate, readOnly,
}: {
  planetId: string;
  color: string;
  onMutate?: () => void;
  readOnly?: boolean;
}) {
  const { session } = useAuth();
  const [entries, setEntries] = useState<ExerciseEntry[]>([]);
  const [kind, setKind] = useState<ExerciseKind>("run");
  const [dur, setDur] = useState(40);
  const [intensity, setIntensity] = useState(6);
  const [saving, setSaving] = useState(false);

  async function reload() {
    if (!session) return;
    setEntries(await api.exercise.list(session.token, planetId));
  }
  useEffect(() => { reload(); }, [session, planetId]);

  async function submit() {
    if (!session) return;
    setSaving(true);
    try {
      await api.exercise.add(session.token, planetId, {
        kind, duration_min: dur, intensity,
      } as Partial<ExerciseEntry>);
      await reload();
      onMutate?.();
    } finally { setSaving(false); }
  }
  async function del(id: string) {
    if (!session) return;
    await api.exercise.del(session.token, planetId, id);
    await reload();
    onMutate?.();
  }

  const chart = useMemo(() => {
    const map = new Map<string, number>();
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      map.set(d.toISOString().slice(0, 10), 0);
    }
    for (const e of entries) {
      const k = e.on.slice(0, 10);
      if (map.has(k)) map.set(k, (map.get(k) ?? 0) + e.trimp);
    }
    return Array.from(map.entries()).map(([on, trimp]) => ({
      on: on.slice(5), trimp: Math.round(trimp),
    }));
  }, [entries]);

  const total = chart.reduce((a, b) => a + b.trimp, 0);
  const sessions = entries.length;
  const trimp = dur * intensity;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Tile label="30d TRIMP" value={total} color={color} />
        <Tile label="Sessions" value={sessions} color={color} />
      </div>

      <div className="h-40 -mx-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chart}>
            <defs>
              <linearGradient id="fmg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.55} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="on" tick={{ fill: "#7a7f96", fontSize: 10 }} tickLine={false} axisLine={false} interval={4} />
            <YAxis hide />
            <Tooltip
              contentStyle={{ background: "#161a2a", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10 }}
              labelStyle={{ color: "#a9adc1" }}
            />
            <Area type="monotone" dataKey="trimp" stroke={color} strokeWidth={2} fill="url(#fmg)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {!readOnly && (
        <section className="hairline rounded-xl p-3 space-y-3">
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">Log a session</div>
          <div className="flex flex-wrap gap-1">
            {KINDS.map((k) => (
              <button
                key={k.id}
                onClick={() => setKind(k.id)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                  kind === k.id ? "text-ink-950" : "hairline text-ink-200"
                }`}
                style={{ background: kind === k.id ? color : "transparent" }}
              >
                {k.icon} {k.label}
              </button>
            ))}
          </div>
          <Slider label={`Duration · ${dur} min`} min={5} max={180} value={dur} onChange={setDur} color={color} />
          <Slider label={`Intensity (RPE) · ${intensity}`} min={1} max={10} value={intensity} onChange={setIntensity} color={color} />
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-300">TRIMP <span className="font-mono font-bold" style={{ color }}>{trimp}</span></span>
            <button
              onClick={submit}
              disabled={saving}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold text-ink-950 disabled:opacity-60"
              style={{ background: color }}
            >
              <Plus size={14} /> Log
            </button>
          </div>
        </section>
      )}

      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">Recent</div>
        <div className="space-y-1 max-h-56 overflow-y-auto">
          {entries.slice(0, 15).map((e) => {
            const k = KINDS.find((x) => x.id === e.kind);
            return (
              <div key={e._id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-white/5 text-sm">
                <div className="w-6 h-6 grid place-items-center rounded" style={{ background: `${color}33`, color }}>
                  {k?.icon}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold truncate">{k?.label}</div>
                  <div className="text-[11px] text-ink-400">
                    {e.duration_min}m · RPE {e.intensity} · {e.on}
                  </div>
                </div>
                <div className="font-mono font-bold tabular-nums" style={{ color }}>
                  {Math.round(e.trimp)}
                </div>
                {!readOnly && (
                  <button
                    onClick={() => del(e._id)}
                    className="p-1 text-ink-400 hover:text-rose-400"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            );
          })}
          {entries.length === 0 && (
            <div className="text-xs text-ink-400 italic py-4 text-center">
              No sessions yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Tile({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="hairline rounded-xl px-3 py-2">
      <div className="text-[10px] uppercase tracking-widest text-ink-400">{label}</div>
      <div className="mt-0.5 font-mono text-xl font-bold tabular-nums" style={{ color }}>{value}</div>
    </div>
  );
}

function Slider({
  label, min, max, value, onChange, color,
}: {
  label: string; min: number; max: number; value: number;
  onChange: (v: number) => void; color: string;
}) {
  return (
    <div>
      <label className="text-xs text-ink-300 block mb-1">{label}</label>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
        style={{ accentColor: color }}
      />
    </div>
  );
}
