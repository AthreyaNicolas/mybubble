import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAuth } from "../lib/auth";
import { useTheme } from "../lib/theme";
import { api } from "../lib/api";
import type { SunProfile, Theme } from "../lib/types";
import { Save, Sparkles, ShieldCheck } from "lucide-react";

const MATERIALS: Theme["material"][] = ["plasma", "crystal", "matte", "liquid"];
const BACKGROUNDS: Theme["background"][] = ["nebula", "void", "dusk", "aurora"];
const TONES = ["supportive", "direct", "playful", "stoic"] as const;
const INTENSITIES = ["gentle", "balanced", "intense"] as const;
const REMINDERS = ["quiet", "digest", "frequent"] as const;

export function SunPanel({
  onOpenInvites,
}: {
  onOpenInvites: () => void;
}) {
  const { session } = useAuth();
  const { theme, setTheme } = useTheme();
  const [sun, setSun] = useState<SunProfile | null>(null);
  const [dirty, setDirty] = useState<Partial<SunProfile>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!session) return;
    api.sun(session.token).then((s) => {
      setSun(s);
      setTheme(s.theme);
    });
  }, [session]);

  if (!sun) return <div className="text-ink-400 text-sm">Loading…</div>;

  const draft = { ...sun, ...dirty };

  function patch<K extends keyof SunProfile>(key: K, val: SunProfile[K]) {
    setDirty((d) => ({ ...d, [key]: val }));
  }

  function patchTheme(p: Partial<Theme>) {
    const merged = { ...draft.theme, ...p };
    setDirty((d) => ({ ...d, theme: merged }));
    setTheme(merged);
  }

  async function save() {
    if (!session) return;
    setSaving(true);
    try {
      const updated = await api.updateSun(session.token, dirty);
      setSun(updated);
      setDirty({});
    } finally {
      setSaving(false);
    }
  }

  const hasChanges = Object.keys(dirty).length > 0;

  return (
    <div className="space-y-6">
      {/* Identity */}
      <Section title="Identity" icon={<Sparkles size={14} />}>
        <Field label="Display name">
          <input
            value={draft.display_name}
            onChange={(e) => patch("display_name", e.target.value)}
            className={inp}
          />
        </Field>
        <Field label="Subtitle">
          <input
            value={draft.subtitle}
            placeholder="A line about how you think about yourself"
            onChange={(e) => patch("subtitle", e.target.value)}
            className={inp}
          />
        </Field>
        <Field label="About me">
          <textarea
            rows={4}
            value={draft.about_me}
            placeholder="What matters to you right now."
            onChange={(e) => patch("about_me", e.target.value)}
            className={`${inp} resize-none`}
          />
        </Field>
        <Field label="Values & tags">
          <TagInput
            tags={draft.values ?? []}
            onChange={(v) => patch("values", v)}
          />
        </Field>
      </Section>

      {/* Theme */}
      <Section title="Look & feel">
        <Field label={`Hue · ${draft.theme.hue}°`}>
          <input
            type="range" min={0} max={360}
            value={draft.theme.hue}
            onChange={(e) => patchTheme({ hue: Number(e.target.value) })}
            className="w-full"
            style={{
              background: `linear-gradient(90deg, ${Array.from({ length: 13 }, (_, i) =>
                `hsl(${i * 30} 80% 55%)`).join(",")})`,
              borderRadius: 999,
              accentColor: `hsl(${draft.theme.hue} 80% 60%)`,
            }}
          />
        </Field>
        <Field label={`Glow · ${draft.theme.glow}`}>
          <input
            type="range" min={0} max={100}
            value={draft.theme.glow}
            onChange={(e) => patchTheme({ glow: Number(e.target.value) })}
            className="w-full"
          />
        </Field>
        <Field label="Material">
          <Chips
            options={MATERIALS as unknown as string[]}
            value={draft.theme.material}
            onChange={(v) => patchTheme({ material: v as Theme["material"] })}
          />
        </Field>
        <Field label="Background">
          <Chips
            options={BACKGROUNDS as unknown as string[]}
            value={draft.theme.background}
            onChange={(v) => patchTheme({ background: v as Theme["background"] })}
          />
        </Field>
      </Section>

      {/* AI prefs */}
      <Section title="AI preferences">
        <Field label="Tone">
          <Chips
            options={TONES as unknown as string[]}
            value={draft.ai_tone}
            onChange={(v) => patch("ai_tone", v as SunProfile["ai_tone"])}
          />
        </Field>
        <Field label="Planning intensity">
          <Chips
            options={INTENSITIES as unknown as string[]}
            value={draft.planning_intensity}
            onChange={(v) =>
              patch("planning_intensity", v as SunProfile["planning_intensity"])
            }
          />
        </Field>
        <Field label="Reminders">
          <Chips
            options={REMINDERS as unknown as string[]}
            value={draft.reminder_style}
            onChange={(v) => patch("reminder_style", v as SunProfile["reminder_style"])}
          />
        </Field>
      </Section>

      <Section title="Privacy & invites" icon={<ShieldCheck size={14} />}>
        <p className="text-sm text-ink-300">
          Your system is private by default. Other people can only enter
          through a unique invite code that you generate and can revoke.
        </p>
        <button
          onClick={onOpenInvites}
          className="mt-3 w-full text-sm py-2 rounded-lg hairline hover:bg-white/5 font-semibold"
        >
          Manage invite codes
        </button>
      </Section>

      {/* Sticky save bar */}
      {hasChanges && (
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="sticky bottom-0 -mx-5 px-5 py-3 glass-strong border-t border-white/5 flex items-center gap-3"
        >
          <span className="text-xs text-ink-300">
            {Object.keys(dirty).length} unsaved change{Object.keys(dirty).length === 1 ? "" : "s"}
          </span>
          <div className="flex-1" />
          <button
            onClick={() => {
              setDirty({});
              setTheme(sun.theme);
            }}
            className="text-sm px-3 py-1.5 rounded-lg hairline text-ink-200"
          >
            Discard
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="text-sm px-4 py-1.5 rounded-lg font-semibold text-ink-950 disabled:opacity-60"
            style={{ background: "var(--c-primary)" }}
          >
            <Save size={14} className="inline -mt-0.5 mr-1" />
            {saving ? "Saving…" : "Save"}
          </button>
        </motion.div>
      )}
    </div>
  );
}

const inp =
  "w-full px-3 py-2 rounded-lg bg-ink-800/60 hairline focus:outline-none focus:border-white/30 text-sm";

function Section({
  title, icon, children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="flex items-center gap-1.5 mb-3">
        {icon && <span className="text-ink-400">{icon}</span>}
        <h3 className="text-[10px] uppercase tracking-widest text-ink-400 font-bold">
          {title}
        </h3>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function Field({
  label, children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <div className="text-xs text-ink-300 mb-1">{label}</div>
      {children}
    </label>
  );
}

function Chips({
  options, value, onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => (
        <button
          key={opt}
          onClick={() => onChange(opt)}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition ${
            value === opt ? "text-ink-950" : "hairline text-ink-200 hover:bg-white/5"
          }`}
          style={{
            background:
              value === opt ? "var(--c-primary)" : "transparent",
          }}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

function TagInput({
  tags, onChange,
}: {
  tags: string[];
  onChange: (v: string[]) => void;
}) {
  const [input, setInput] = useState("");
  function add() {
    const v = input.trim();
    if (!v || tags.includes(v)) return;
    onChange([...tags, v]);
    setInput("");
  }
  return (
    <div className={`${inp} flex flex-wrap items-center gap-1.5 min-h-[40px]`}>
      {tags.map((t) => (
        <span
          key={t}
          className="pill"
          style={{ background: "var(--c-primary-soft)", color: "var(--c-primary)" }}
        >
          {t}
          <button
            onClick={() => onChange(tags.filter((x) => x !== t))}
            className="opacity-60 hover:opacity-100"
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={input}
        placeholder={tags.length === 0 ? "add a value…" : ""}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !input && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        className="flex-1 min-w-[80px] bg-transparent focus:outline-none text-sm"
      />
    </div>
  );
}
