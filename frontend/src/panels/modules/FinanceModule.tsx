import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../../lib/auth";
import { api } from "../../lib/api";
import type { Category, Txn, TxnKind } from "../../lib/types";

const EXPENSE: Category[] = ["housing","food","transport","entertainment","health","shopping","savings","other"];
const INCOME: Category[] = ["salary","side_income","investment"];

const CC: Record<Category, string> = {
  salary: "#34d399", side_income: "#22d3ee", investment: "#a78bfa",
  housing: "#f97316", food: "#fbbf24", transport: "#60a5fa",
  entertainment: "#f43f5e", health: "#10b981", shopping: "#ec4899",
  savings: "#a3e635", other: "#94a3b8",
};

export function FinanceModule({
  planetId, color, onMutate, readOnly,
}: {
  planetId: string; color: string; onMutate?: () => void; readOnly?: boolean;
}) {
  const { session } = useAuth();
  const [txns, setTxns] = useState<Txn[]>([]);
  const [kind, setKind] = useState<TxnKind>("expense");
  const [amount, setAmount] = useState<number>(20);
  const [category, setCategory] = useState<Category>("food");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);

  async function reload() {
    if (!session) return;
    setTxns(await api.finance.list(session.token, planetId));
  }
  useEffect(() => { reload(); }, [session, planetId]);

  const cats = kind === "income" ? INCOME : EXPENSE;
  useEffect(() => {
    if (!cats.includes(category)) setCategory(cats[0]);
  }, [kind]);

  async function submit() {
    if (!session || !amount) return;
    setSaving(true);
    try {
      await api.finance.add(session.token, planetId, {
        kind, amount, category, description: desc,
      } as Partial<Txn>);
      setDesc("");
      await reload();
      onMutate?.();
    } finally { setSaving(false); }
  }
  async function del(id: string) {
    if (!session) return;
    await api.finance.del(session.token, planetId, id);
    await reload();
    onMutate?.();
  }

  const chart = useMemo(() => {
    const map = new Map<string, { on: string; income: number; expense: number }>();
    const today = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const k = d.toISOString().slice(0, 10);
      map.set(k, { on: k.slice(5), income: 0, expense: 0 });
    }
    for (const t of txns) {
      const k = t.on.slice(0, 10);
      const row = map.get(k);
      if (row) {
        if (t.kind === "income") row.income += t.amount;
        else row.expense += t.amount;
      }
    }
    return Array.from(map.values());
  }, [txns]);

  const income = chart.reduce((a, b) => a + b.income, 0);
  const expense = chart.reduce((a, b) => a + b.expense, 0);
  const net = income - expense;
  const rate = income > 0 ? (net / income) * 100 : 0;

  const byCat = useMemo(() => {
    const out: Record<string, number> = {};
    for (const t of txns) {
      if (t.kind !== "expense") continue;
      out[t.category] = (out[t.category] ?? 0) + t.amount;
    }
    return Object.entries(out).map(([name, value]) => ({ name, value }));
  }, [txns]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Tile label="Income 30d" value={`$${fmt(income)}`} accent="text-emerald-400" />
        <Tile label="Expense 30d" value={`$${fmt(expense)}`} accent="text-rose-400" />
        <Tile label="Net" value={`${net >= 0 ? "+" : "-"}$${fmt(Math.abs(net))}`} accent="" color={color} />
        <Tile label="Save rate" value={`${rate.toFixed(0)}%`} accent="" color={color} />
      </div>

      <div className="grid grid-cols-1 gap-3">
        <div className="hairline rounded-xl p-2">
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold px-1 mb-1">Cashflow</div>
          <div className="h-32">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <XAxis dataKey="on" tick={{ fill: "#7a7f96", fontSize: 9 }} tickLine={false} axisLine={false} interval={4} />
                <Tooltip contentStyle={{ background: "#161a2a", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10 }} labelStyle={{ color: "#a9adc1" }} />
                <Bar dataKey="income" stackId="a" fill="#34d399" />
                <Bar dataKey="expense" stackId="b" fill="#f43f5e" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        {byCat.length > 0 && (
          <div className="hairline rounded-xl p-2">
            <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold px-1 mb-1">By category</div>
            <div className="h-36">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCat} dataKey="value" innerRadius={32} outerRadius={56} paddingAngle={2}>
                    {byCat.map((e) => (
                      <Cell key={e.name} fill={CC[e.name as Category] ?? "#94a3b8"} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#161a2a", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {!readOnly && (
        <section className="hairline rounded-xl p-3 space-y-3">
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">Log transaction</div>
          <div className="flex gap-1">
            {(["expense","income"] as TxnKind[]).map((k) => (
              <button
                key={k}
                onClick={() => setKind(k)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1 ${
                  kind === k
                    ? k === "income" ? "bg-emerald-400 text-ink-950" : "bg-rose-400 text-ink-950"
                    : "hairline text-ink-200"
                }`}
              >
                {k === "income" ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                {k}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="flex hairline rounded-lg overflow-hidden bg-ink-800/60 w-24">
              <span className="px-2 py-1.5 text-ink-400 text-sm">$</span>
              <input
                type="number" min={0} step="0.01" value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full bg-transparent px-1 py-1.5 focus:outline-none font-mono text-sm"
              />
            </div>
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="note"
              className="flex-1 px-2 py-1.5 rounded-lg bg-ink-800/60 hairline focus:outline-none text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                  category === c ? "text-ink-950" : "hairline text-ink-200"
                }`}
                style={{ background: category === c ? CC[c] : "transparent" }}
              >
                {c.replace("_", " ")}
              </button>
            ))}
          </div>
          <button
            onClick={submit}
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-sm font-bold text-ink-950 disabled:opacity-60"
            style={{ background: color }}
          >
            <Plus size={14} /> Add
          </button>
        </section>
      )}

      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">Recent</div>
        <div className="space-y-1 max-h-56 overflow-y-auto">
          {txns.slice(0, 30).map((t) => (
            <div key={t._id} className="flex items-center gap-2 p-1.5 rounded text-sm hover:bg-white/5">
              <div className="w-1.5 h-7 rounded" style={{ background: CC[t.category] }} />
              <div className="flex-1 min-w-0">
                <div className="font-semibold truncate">
                  {t.description || t.category.replace("_", " ")}
                </div>
                <div className="text-[10px] text-ink-400">
                  {t.category.replace("_", " ")} · {t.on}
                </div>
              </div>
              <div className={`font-mono font-bold tabular-nums text-xs ${t.kind === "income" ? "text-emerald-400" : "text-rose-400"}`}>
                {t.kind === "income" ? "+" : "−"}${fmt(t.amount)}
              </div>
              {!readOnly && (
                <button onClick={() => del(t._id)} className="p-0.5 text-ink-400 hover:text-rose-400">
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
          {txns.length === 0 && (
            <div className="text-xs text-ink-400 italic py-4 text-center">No transactions yet.</div>
          )}
        </div>
      </section>
    </div>
  );
}

function Tile({ label, value, accent, color }: { label: string; value: string; accent?: string; color?: string }) {
  return (
    <div className="hairline rounded-xl px-3 py-2">
      <div className="text-[10px] uppercase tracking-widest text-ink-400">{label}</div>
      <div
        className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${accent || ""}`}
        style={!accent && color ? { color } : undefined}
      >
        {value}
      </div>
    </div>
  );
}

function fmt(n: number) {
  return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
}
