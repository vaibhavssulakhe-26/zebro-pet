"use client";

import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./api-client";
import { getClientAuth } from "./firebase-client";

interface AuthValue {
  user: User | null;
  ready: boolean;
  signup: (email: string, password: string, username: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Missing or invalid Firebase config must not break public pages.
    try {
      return onAuthStateChanged(getClientAuth(), (u) => {
        setUser(u);
        setReady(true);
      });
    } catch (err) {
      console.warn("Firebase auth unavailable:", (err as Error).message);
      setReady(true);
    }
  }, []);

  const signup = useCallback(async (email: string, password: string, username: string) => {
    await createUserWithEmailAndPassword(getClientAuth(), email, password);
    await api("/api/user", { method: "POST", json: { username } });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(getClientAuth(), email, password);
    } catch (err) {
      if (!isNetworkError(err)) throw err;
      // one retry for flaky connections; bad credentials are never retried
      await new Promise((r) => setTimeout(r, 800));
      await signInWithEmailAndPassword(getClientAuth(), email, password);
    }
  }, []);

  const logout = useCallback(() => signOut(getClientAuth()), []);

  const value = useMemo(() => ({ user, ready, signup, login, logout }), [user, ready, signup, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth outside AuthProvider");
  return v;
}

function isNetworkError(err: unknown) {
  return (err as { code?: string })?.code === "auth/network-request-failed";
}

export function friendlyAuthError(err: unknown) {
  const code = (err as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/email-already-in-use": "That email already has an account. Try logging in.",
    "auth/invalid-credential": "Wrong email or password.",
    "auth/wrong-password": "Wrong email or password.",
    "auth/user-not-found": "Wrong email or password.",
    "auth/too-many-requests": "Too many attempts. Wait a moment and try again.",
    "auth/network-request-failed": "Can't reach the server. Check your connection and try again (your password wasn't the problem).",
    "auth/invalid-api-key": "Sign-in isn't configured on this deployment (invalid Firebase key).",
    "auth/configuration-not-found": "Sign-in isn't configured on this deployment.",
  };
  return map[code] ?? (err as Error)?.message ?? "Something went wrong";
}
