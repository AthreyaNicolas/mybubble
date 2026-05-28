import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { api } from "./api";
import type { Session } from "./types";

interface AuthCtx {
  session: Session | null;
  loading: boolean;
  login: (email: string) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

const STORAGE_KEY = "throughline.token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const t = localStorage.getItem(STORAGE_KEY);
    if (!t) {
      setLoading(false);
      return;
    }
    api
      .me(t)
      .then(setSession)
      .catch(() => localStorage.removeItem(STORAGE_KEY))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string) => {
    const s = await api.login(email);
    localStorage.setItem(STORAGE_KEY, s.token);
    setSession(s);
  };
  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  };
  const refresh = async () => {
    if (!session) return;
    const s = await api.me(session.token);
    setSession(s);
  };

  return (
    <Ctx.Provider value={{ session, loading, login, logout, refresh }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("AuthProvider missing");
  return v;
}
