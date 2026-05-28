import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import type { Habit, HabitCheck } from "../../lib/types";

const COLORS = ["#a78bfa", "#22d3ee", "#fbbf24", "#f43f5e", "#34d399", "#f97316"];

export function HabitsModule({
  planetId, color, onMutate, readOnly,
}: {
  planetId: string; color: string; onMutate?: () => void; readOnly?: boolean;
}) {
  const { session } = useAuth();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [checks, setChecks] = useState<HabitCheck[]>([]);
  const [name, setName] = useState("");
  const [hcolor, setHcolor] = useState(COLORS[0]);
  const [cadence, setCadence] = useState<"daily" | "weekdays" | "weekly">("daily");
  const [err, setErr] = useState<string | null>(null);

  async function reload() {
    if (!session) return;
    const [h, c] = await Promise.all([
      api.habits.list(session.token, planetId),
      api.habits.checks(session.token, planetId),
    ]);
    setHabits(h); setChecks(c);
  }
  useEffect(() => { reload(); }, [session, planetId]);

  async function create() {
    if (!session || !name.trim()) return;
    setErr(null);
    try {
      await api.habits.add(session.token, planetId, {
        name: name.trim(), color: hcolor, cadence,
      } as Partial<Habit>);
      setName("");
      await reload();
      onMutate?.();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed");
    }
  }
  async function toggle(habit_id: string, on: string) {
    if (!session) return;
    await api.habits.check(session.token, planetId, habit_id, on);
    await reload();
    onMutate?.();
  }
  async function del(id: string) {
    if (!session) return;
    await api.habits.del(session.token, planetId, id);
    await reload();
    onMutate?.();
  }

  const days = useMemo(() => {
    const out: string[] = [];
    const today = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      out.push(d.toISOString().slice(0, 10));
    }
    return out;
  }, []);

  const checked = useMemo(() => {
    const s = new Set<string>();
    for (const c of checks) s.add(`${c.habit_id}|${c.on.slice(0, 10)}`);
    return s;
  }, [checks]);

  const todayKey = days[days.length - 1];
  const doneToday = habits.filter((h) => checked.has(`${h._id}|${todayKey}`)).length;
  const rate = habits.length ? Math.round((doneToday / habits.length) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Tile label="Active" value={habits.length} color={color} />
        <Tile label="Done today" value={`${doneToday}/${habits.length}`} color={color} />
        <Tile label="Rate" value={`${rate}%`} color={color} />
      </div>

      {/* Habit grid */}
      {habits.length > 0 && (
        <section className="hairline rounded-xl p-3 overflow-x-auto">
          <div className="grid gap-1 min-w-[440px]" style={{ gridTemplateColumns: `120px repeat(${days.length}, 1fr) 24px` }}>
            <div></div>
            {days.map((d, i) => (
              <div key={d} className={`text-[9px] text-center ${i === days.length - 1 ? "text-white font-bold" : "text-ink-500"}`}>
                {i % 3 === 0 ? d.slice(5) : ""}
              </div>
            ))}
            <div></div>
            {habits.map((h) => (
              <div key={h._id} className="contents">
                <div className="text-xs truncate flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full" style={{ background: h.color }} />
                  {h.name}
                </div>
                {days.map((d) => {
                  const c = checked.has(`${h._id}|${d}`);
                  return (
                    <button
                      key={d}
                      disabled={readOnly}
                      onClick={() => toggle(h._id, d)}
                      className={`aspect-square rounded-[3px] ${d === todayKey ? "ring-1 ring-white/30" : ""}`}
                      style={{ background: c ? h.color : "rgba(255,255,255,0.05)" }}
                    />
                  );
                })}
                {!readOnly ? (
                  <button onClick={() => del(h._id)} className="p-0.5 text-ink-500 hover:text-rose-400">
                    <Trash2 size={10} />
                  </button>
                ) : <div />}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Today's quick-check */}
      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">Today</div>
        <div className="grid grid-cols-1 gap-1.5">
          {habits.map((h) => {
            const c = checked.has(`${h._id}|${todayKey}`);
            return (
              <button
                key={h._id}
                disabled={readOnly}
                onClick={() => toggle(h._id, todayKey)}
                className="p-2 rounded-lg flex items-center gap-2 transition text-sm border"
                style={{
                  background: c ? `${h.color}22` : "transparent",
                  borderColor: c ? h.color : "rgba(255,255,255,0.1)",
                }}
              >
                <div className="w-6 h-6 grid place-items-center rounded-full" style={{
                  background: c ? h.color : "rgba(255,255,255,0.06)",
                  color: c ? "#0b0d18" : "white",
                }}>
                  {c ? <Check size={12} /> : <Plus size={12} />}
                </div>
                <span className="flex-1 text-left font-semibold">{h.name}</span>
                <span className="text-[10px] text-ink-400 capitalize">{h.cadence}</span>
              </button>
            );
          })}
        </div>
      </section>

      {!readOnly && (
        <section className="hairline rounded-xl p-3 space-y-2">
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">Add habit</div>
          <input
            placeholder="e.g. Read 20 pages"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-ink-800/60 hairline focus:outline-none text-sm"
          />
          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-400">Cadence:</span>
            {(["daily", "weekdays", "weekly"] as const).map((c) => (
              <button
                key={c}
                onClick={() => setCadence(c)}
                className={`px-2 py-1 rounded-full font-semibold ${
                  cadence === c ? "text-ink-950" : "hairline text-ink-200"
                }`}
                style={{ background: cadence === c ? color : "transparent" }}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setHcolor(c)}
                className={`w-5 h-5 rounded-full ${hcolor === c ? "ring-2 ring-white" : ""}`}
                style={{ background: c }}
              />
            ))}
            <div className="flex-1" />
            <button
              onClick={create}
              className="px-3 py-1.5 rounded-lg text-sm font-bold text-ink-950"
              style={{ background: color }}
            >
              <Plus size={14} className="inline -mt-0.5" /> Add
            </button>
          </div>
          {err && <div className="text-rose-400 text-xs">{err}</div>}
        </section>
      )}
    </div>
  );
}

function Tile({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="hairline rounded-xl px-3 py-2">
      <div className="text-[10px] uppercase tracking-widest text-ink-400">{label}</div>
      <div className="mt-0.5 font-mono text-lg font-bold tabular-nums" style={{ color }}>{value}</div>
    </div>
  );
}
