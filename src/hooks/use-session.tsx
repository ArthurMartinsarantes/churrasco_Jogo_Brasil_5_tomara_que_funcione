import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Session = {
  session_token: string;
  participant_id: string;
  room_id: string;
  display_name: string;
  is_admin: boolean;
  avatar_icon?: string;
};

const KEY = "hexa_session";

export function readSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s?.session_token || !s?.participant_id || !s?.room_id) return null;
    if (!s.avatar_icon) s.avatar_icon = "⚽";
    return s as Session;
  } catch {
    return null;
  }
}

export function writeSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify({ avatar_icon: "⚽", ...s }));
  window.dispatchEvent(new Event("hexa-session"));
}

export function patchSession(p: Partial<Session>) {
  const cur = readSession();
  if (!cur) return;
  writeSession({ ...cur, ...p });
}

export function clearSession() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("hexa-session"));
}

const Ctx = createContext<{ session: Session | null; loading: boolean }>({
  session: null,
  loading: true,
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSession(readSession());
    setLoading(false);
    const refresh = () => setSession(readSession());
    window.addEventListener("hexa-session", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("hexa-session", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  return <Ctx.Provider value={{ session, loading }}>{children}</Ctx.Provider>;
}

export function useSession() {
  return useContext(Ctx);
}
