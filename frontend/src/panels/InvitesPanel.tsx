import { useEffect, useState } from "react";
import { Check, Copy, Link2, Plus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";
import type { AccessGrant, AccessLevel, Invitation, PlanetSlot, ScopeType } from "../lib/types";

interface Props {
  planets: PlanetSlot[];
  onVisit?: (ownerId: string) => void;
}

const LEVELS: { id: AccessLevel; label: string; hint: string }[] = [
  { id: "view_sun_only",        label: "Sun only",     hint: "See identity + theme only" },
  { id: "view_selected_planets",label: "Selected planets", hint: "Only the planets you pick" },
  { id: "view_full_system",     label: "Full system",  hint: "All planets read-only" },
];

export function InvitesPanel({ planets, onVisit }: Props) {
  const { session } = useAuth();
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [grants, setGrants] = useState<AccessGrant[]>([]);
  const [byMe, setByMe] = useState<AccessGrant[]>([]);
  const [creating, setCreating] = useState(false);
  const [redeemCode, setRedeemCode] = useState("");
  const [redeemErr, setRedeemErr] = useState<string | null>(null);

  // Form
  const [level, setLevel] = useState<AccessLevel>("view_full_system");
  const [expires, setExpires] = useState<number>(7);
  const [maxRed, setMaxRed] = useState<number>(1);
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function reload() {
    if (!session) return;
    const [i, g, b] = await Promise.all([
      api.invites.list(session.token),
      api.invites.grantedToMe(session.token),
      api.invites.grantedByMe(session.token),
    ]);
    setInvites(i); setGrants(g); setByMe(b);
  }
  useEffect(() => { reload(); }, [session]);

  async function create() {
    if (!session) return;
    setBusy(true);
    try {
      const scope_type: ScopeType =
        level === "view_selected_planets" ? "selected_planets" : "system";
      await api.invites.create(session.token, {
        scope_type,
        access_level: level,
        expires_in_days: expires,
        max_redemptions: maxRed,
        requires_owner_approval: requiresApproval,
        scope_planet_ids: scope_type === "selected_planets" ? selected : undefined,
        note: note || null,
      });
      setNote("");
      setCreating(false);
      await reload();
    } finally { setBusy(false); }
  }

  async function revoke(id: string) {
    if (!session) return;
    await api.invites.revoke(session.token, id);
    await reload();
  }

  async function redeem() {
    if (!session || !redeemCode.trim()) return;
    setRedeemErr(null);
    try {
      const g = await api.invites.redeem(session.token, redeemCode.trim());
      setRedeemCode("");
      await reload();
      onVisit?.(g.owner_user_id);
    } catch (e: unknown) {
      setRedeemErr(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">Codes I've issued</div>
          <button
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold text-ink-950"
            style={{ background: "var(--c-primary)" }}
          >
            <Plus size={12} /> New
          </button>
        </div>

        {creating && (
          <div className="hairline rounded-xl p-3 mb-3 space-y-3">
            <div>
              <div className="text-xs text-ink-300 mb-1">Access level</div>
              <div className="flex flex-col gap-1">
                {LEVELS.map((l) => (
                  <button
                    key={l.id}
                    onClick={() => setLevel(l.id)}
                    className={`text-left p-2 rounded-lg border text-xs ${
                      level === l.id ? "border-white/30" : "border-white/10 hover:bg-white/5"
                    }`}
                    style={level === l.id ? { background: "var(--c-primary-soft)" } : undefined}
                  >
                    <div className="font-semibold">{l.label}</div>
                    <div className="text-ink-400">{l.hint}</div>
                  </button>
                ))}
              </div>
            </div>

            {level === "view_selected_planets" && (
              <div>
                <div className="text-xs text-ink-300 mb-1">Pick planets</div>
                <div className="flex flex-wrap gap-1">
                  {planets.map((p) => (
                    <button
                      key={p._id}
                      onClick={() =>
                        setSelected((s) => s.includes(p._id) ? s.filter((x) => x !== p._id) : [...s, p._id])
                      }
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        selected.includes(p._id) ? "text-ink-950" : "hairline text-ink-200"
                      }`}
                      style={selected.includes(p._id) ? { background: p.color } : undefined}
                    >
                      {p.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <Num label="Expires in (days)" value={expires} onChange={setExpires} min={0} />
              <Num label="Max redemptions" value={maxRed} onChange={setMaxRed} min={1} />
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-200">
              <input
                type="checkbox"
                checked={requiresApproval}
                onChange={(e) => setRequiresApproval(e.target.checked)}
              />
              Require my approval before they see anything
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="optional note (only you see it)"
              className="w-full px-2 py-1.5 rounded-lg bg-ink-800/60 hairline focus:outline-none text-sm"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setCreating(false)}
                className="flex-1 py-2 rounded-lg hairline text-sm text-ink-200"
              >
                Cancel
              </button>
              <button
                onClick={create}
                disabled={busy}
                className="flex-1 py-2 rounded-lg text-sm font-bold text-ink-950 disabled:opacity-60"
                style={{ background: "var(--c-primary)" }}
              >
                Generate code
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {invites.length === 0 && (
            <div className="text-xs text-ink-400 italic">No active invites.</div>
          )}
          {invites.map((inv) => {
            const expired = inv.expires_at && new Date(inv.expires_at) < new Date();
            const dead = inv.revoked_at || expired || inv.redemption_count >= inv.max_redemptions;
            return (
              <div key={inv._id} className={`hairline rounded-xl p-3 ${dead ? "opacity-60" : ""}`}>
                <div className="flex items-center gap-2">
                  <CodeChip code={inv.code} />
                  <div className="flex-1" />
                  {!dead && (
                    <button onClick={() => revoke(inv._id)} className="p-1.5 text-ink-400 hover:text-rose-400">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
                <div className="mt-2 text-[11px] text-ink-400 leading-relaxed">
                  <span className="text-ink-200">{inv.access_level.replace(/_/g, " ")}</span>{" · "}
                  uses: <span className="text-ink-200">{inv.redemption_count}/{inv.max_redemptions}</span>
                  {inv.expires_at && (
                    <> · expires <span className="text-ink-200">{new Date(inv.expires_at).toLocaleDateString()}</span></>
                  )}
                  {inv.revoked_at && <> · <span className="text-rose-300">revoked</span></>}
                  {expired && !inv.revoked_at && <> · <span className="text-amber-300">expired</span></>}
                  {inv.note && <> · note: <span className="text-ink-300 italic">"{inv.note}"</span></>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Redeem */}
      <section>
        <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">
          Redeem a code
        </div>
        <div className="hairline rounded-xl p-3 flex gap-2">
          <input
            placeholder="AB3K-7XQ9-LM2P"
            value={redeemCode}
            onChange={(e) => setRedeemCode(e.target.value.toUpperCase())}
            className="flex-1 px-3 py-2 rounded-lg bg-ink-800/60 hairline focus:outline-none font-mono text-sm tracking-wider"
          />
          <button
            onClick={redeem}
            className="px-3 py-2 rounded-lg text-sm font-bold text-ink-950"
            style={{ background: "var(--c-primary)" }}
          >
            <UserPlus size={14} className="inline -mt-0.5 mr-1" /> Enter
          </button>
        </div>
        {redeemErr && <div className="mt-2 text-rose-400 text-xs">{redeemErr}</div>}
      </section>

      {grants.length > 0 && (
        <section>
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">
            Systems I can visit
          </div>
          <div className="space-y-2">
            {grants.map((g) => (
              <button
                key={g._id}
                onClick={() => onVisit?.(g.owner_user_id)}
                className="w-full text-left hairline rounded-xl p-3 hover:bg-white/5 inline-flex items-center gap-2"
              >
                <Link2 size={14} style={{ color: "var(--c-primary)" }} />
                <span className="text-sm font-semibold">Visit owner's system</span>
                <span className="text-[11px] text-ink-400 ml-auto">
                  {g.access_level.replace(/_/g, " ")}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {byMe.filter((g) => !g.revoked_at).length > 0 && (
        <section>
          <div className="text-[10px] uppercase tracking-widest text-ink-400 font-bold mb-2">
            People with access to my system
          </div>
          <div className="space-y-2">
            {byMe.filter((g) => !g.revoked_at).map((g) => (
              <div key={g._id} className="hairline rounded-xl p-3 flex items-center gap-2 text-xs">
                <ShieldCheck size={14} className="text-emerald-400" />
                <span className="font-mono text-ink-200">{g.grantee_user_id.slice(0, 8)}…</span>
                <span className="text-ink-400 ml-2">{g.access_level.replace(/_/g, " ")}</span>
                <button
                  onClick={async () => {
                    if (!session) return;
                    await api.invites.revokeGrant(session.token, g._id);
                    await reload();
                  }}
                  className="ml-auto px-2 py-1 rounded text-rose-300 hover:bg-rose-400/10"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function CodeChip({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(code);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg font-mono tracking-wider text-sm"
      style={{ background: "var(--c-primary-soft)", color: "var(--c-primary)" }}
    >
      {code}
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

function Num({
  label, value, onChange, min = 0,
}: {
  label: string; value: number; onChange: (v: number) => void; min?: number;
}) {
  return (
    <label className="block">
      <div className="text-xs text-ink-300 mb-1">{label}</div>
      <input
        type="number"
        min={min}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full px-2 py-1.5 rounded-lg bg-ink-800/60 hairline focus:outline-none font-mono text-sm"
      />
    </label>
  );
}
