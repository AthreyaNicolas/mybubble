import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, LogIn } from "lucide-react";
import { useAuth } from "../lib/auth";
import { api } from "../lib/api";

interface DemoUser {
  email: string; name: string; avatar: string;
  tenant_name: string; plan: string;
}

export function Login({ go }: { go: (r: string) => void }) {
  const { login } = useAuth();
  const [users, setUsers] = useState<DemoUser[]>([]);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.demoUsers().then(setUsers).catch(() => {});
  }, []);

  async function submit(e?: React.FormEvent, override?: string) {
    e?.preventDefault();
    const target = override ?? email;
    if (!target) return;
    setBusy(true); setErr(null);
    try {
      await login(target);
      go("dashboard");
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Login failed");
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-full relative">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--app-bg)" }} />
      <header className="max-w-6xl mx-auto p-6">
        <button onClick={() => go("landing")} className="flex items-center gap-2 text-sm text-ink-300 hover:text-white">
          <ArrowLeft size={16} /> Back
        </button>
      </header>
      <main className="max-w-md mx-auto px-6 mt-10">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-2xl p-8">
          <h1 className="text-3xl font-display font-extrabold">Enter your system</h1>
          <p className="mt-2 text-ink-300 text-sm">
            Demo only — pick a seeded user or type any seeded email.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-3">
            <input
              type="email" placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-ink-800/60 hairline focus:outline-none focus:border-white/30 transition"
            />
            <button
              type="submit" disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-ink-950 font-semibold disabled:opacity-60"
              style={{ background: "var(--c-primary)" }}
            >
              <LogIn size={16} /> Sign in
            </button>
            {err && <div className="text-rose-400 text-sm">{err}</div>}
          </form>

          <div className="my-6 text-center text-xs text-ink-400 tracking-widest">OR PICK A DEMO USER</div>

          <div className="space-y-2">
            {users.map((u) => (
              <button
                key={u.email}
                onClick={() => submit(undefined, u.email)}
                className="w-full flex items-center gap-3 p-3 rounded-xl hairline hover:bg-white/5 transition text-left"
              >
                <img src={u.avatar} alt={u.name} className="w-10 h-10 rounded-full bg-ink-700" />
                <div className="flex-1">
                  <div className="font-semibold text-sm">{u.name}</div>
                  <div className="text-xs text-ink-400">
                    {u.email} · {u.tenant_name}
                  </div>
                </div>
                <span className="pill" style={{
                  background: u.plan === "pro" ? "var(--c-primary-soft)" : "rgba(255,255,255,0.05)",
                  color: u.plan === "pro" ? "var(--c-primary)" : "#a9adc1",
                }}>{u.plan}</span>
              </button>
            ))}
          </div>
        </motion.div>
      </main>
    </div>
  );
}
