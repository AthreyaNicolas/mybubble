import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BookOpen, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import type { StudyKind, StudySession } from "../../lib/types";

const KINDS: StudyKind[] = ["lecture", "reading", "problem_set", "project", "revision"];

export function StudyModule({
  planetId, color, onMutate, readOnly,
}: {
  planetId: string; color: string; onMutate?: () => void; readOnly?: boolean;
}) {
  const { session } = useAuth();
  const [entries, setEntries] = useState<StudySession[]>([]);
  const [kind, setKind] = useState<StudyKind>("reading");
  const [subject, setSubject] = useState("Linear Algebra");
  const [dur, setDur] = useState(45);
  const [focus, setFocus] = useState(7);
  const [saving, setSaving] = useState(false);

  async function reload() {
    if (!session) return;
    setEntries(await api.study.list(session.token, planetId));
  }
  useEffect(() => { reload(); }, [session, planetId]);

  async function submit() {
    if (!session || !subject.trim()) return;
    setSaving(true);
    try {
      await api.study.add(session.token, planetId, {
        kind, subject, duration_min: dur, focus,
      } as Partial<StudySession>);
      await reload();
      onMutate?.();
    } finally { setSaving(false); }
  }
  async function del(id: string) {
    if (!session) return;
    await api.study.del(session.token, planetId, id);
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
      if (map.has(k)) map.set(k, (map.get(k) ?? 0) + e.mastery_delta);
    }
    return Array.from(map.entries()).map(([on, v]) => ({
      on: on.slice(5), mastery: Math.round(v * 10) / 10,
    }));
  }, [entries]);

  // Subject mastery rollup (sum mastery_delta per subject, last 30d)
  const bySubject = useMemo(() => {
    const out: Record<string, number> = {};
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    for (const e of entries) {
      if (new Date(e.on) < cutoff) continue;
      out[e.subject] = (out[e.subject] ?? 0) + e.mastery_delta;
    }
    return Object.entries(out)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [entries]);

  const total = chart.reduce((a, b) => a + b.mastery, 0);
  const weekTotal = chart.slice(-7).reduce((a, b) => a + b.mastery, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Tile label="30d mastery" value={total.toFixed(0)} color={color} />
        <Tile label="Last 7 days" value={weekTotal.toFixed(0)} color={color} />
      </div>

      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chart}>
            <defs>
              <linearGradient id="smg" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.55} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
            <XAxis dataKey="on" tick={{ fill: "#7a7f96", fontSize: 10 }} tickLine={false} axisLine={false} interval={4} />
            <YAxis hide />
            <Tooltip contentStyle={{ background: "#161a2a", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10 }} labelStyle={{ color: "#a9adc1" }} />
            <Area type="monotone" dataKey="mastery" stroke={color} strokeWidth={2} fill="url(#smg)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {bySubject.length > 0 && (
        <section>
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">Subjects this month</div>
          <div className="space-y-1.5">
            {bySubject.map(([name, m]) => {
              const pct = Math.min(100, m * 4);  // 25 mastery → full bar
              return (
                <div key={name} className="text-xs">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-semibold">{name}</span>
                    <span className="font-mono text-ink-400">{m.toFixed(1)}</span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {!readOnly && (
        <section className="hairline rounded-xl p-3 space-y-2">
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">Log session</div>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Subject"
            className="w-full px-3 py-2 rounded-lg bg-ink-800/60 hairline focus:outline-none text-sm"
          />
          <div className="flex flex-wrap gap-1">
            {KINDS.map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`px-2 py-1 rounded-full text-[11px] font-semibold capitalize ${
                  kind === k ? "text-ink-950" : "hairline text-ink-200"
                }`}
                style={{ background: kind === k ? color : "transparent" }}
              >
                {k.replace("_", " ")}
              </button>
            ))}
          </div>
          <Slider label={`Duration · ${dur} min`} min={10} max={180} value={dur} onChange={setDur} color={color} />
          <Slider label={`Focus · ${focus}/10`} min={1} max={10} value={focus} onChange={setFocus} color={color} />
          <button
            onClick={submit}
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-sm font-bold text-ink-950 disabled:opacity-60"
            style={{ background: color }}
          >
            <BookOpen size={14} /> Log
          </button>
        </section>
      )}

      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">Recent</div>
        <div className="space-y-1 max-h-56 overflow-y-auto">
          {entries.slice(0, 15).map((e) => (
            <div key={e._id} className="flex items-center gap-2 p-1.5 rounded text-sm hover:bg-white/5">
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">{e.subject}</div>
                <div className="text-[10px] text-ink-400">
                  {e.kind.replace("_", " ")} · {e.duration_min}m · focus {e.focus}
                </div>
              </div>
              <div className="font-mono font-bold tabular-nums text-xs" style={{ color }}>
                +{e.mastery_delta.toFixed(1)}
              </div>
              {!readOnly && (
                <button onClick={() => del(e._id)} className="p-0.5 text-ink-400 hover:text-rose-400">
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
          {entries.length === 0 && (
            <div className="text-xs text-ink-400 italic py-4 text-center">No sessions yet.</div>
          )}
        </div>
      </section>
    </div>
  );
}

function Tile({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="hairline rounded-xl px-3 py-2">
      <div className="text-[10px] uppercase tracking-widest text-ink-400">{label}</div>
      <div className="mt-0.5 font-mono text-xl font-bold tabular-nums" style={{ color }}>{value}</div>
    </div>
  );
}

function Slider({ label, min, max, value, onChange, color }: {
  label: string; min: number; max: number; value: number;
  onChange: (v: number) => void; color: string;
}) {
  return (
    <div>
      <label className="text-xs text-ink-300 block mb-1">{label}</label>
      <input
        type="range" min={min} max={max} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full" style={{ accentColor: color }}
      />
    </div>
  );
}
