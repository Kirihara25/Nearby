"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { LoginResponseDto } from "@/types/api-contract";

export type SessionUser = LoginResponseDto["user"];
type SessionContextValue = {
  user: SessionUser | null;
  expiresAt: number | null;
  ready: boolean;
  setUser: (user: SessionUser | null, expiresAt?: number | null) => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);
const STORAGE_KEY = "nearby.session.v2";
type StoredSession = { user: SessionUser; expiresAt: number | null };

const toMilliseconds = (expiresAt: number | null) => {
  if (!expiresAt) return null;
  return expiresAt < 1_000_000_000_000 ? expiresAt * 1000 : expiresAt;
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<SessionUser | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let nextSession: StoredSession | null = null;
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StoredSession;
        const expiry = toMilliseconds(parsed.expiresAt);
        if (!expiry || expiry > Date.now()) nextSession = { user: parsed.user, expiresAt: expiry };
        else window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    const frame = window.requestAnimationFrame(() => {
      setUserState(nextSession?.user ?? null);
      setExpiresAt(nextSession?.expiresAt ?? null);
      setReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const clear = () => {
      setUserState(null);
      setExpiresAt(null);
      window.localStorage.removeItem(STORAGE_KEY);
    };
    window.addEventListener("nearby:auth-required", clear);
    return () => window.removeEventListener("nearby:auth-required", clear);
  }, []);

  const setUser = useCallback((next: SessionUser | null, nextExpiresAt: number | null = null) => {
    const normalizedExpiry = toMilliseconds(nextExpiresAt);
    setUserState(next);
    setExpiresAt(next ? normalizedExpiry : null);
    if (next) window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: next, expiresAt: normalizedExpiry } satisfies StoredSession));
    else window.localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(() => ({ user, expiresAt, ready, setUser }), [user, expiresAt, ready, setUser]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used within SessionProvider");
  return value;
}
