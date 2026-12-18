"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEACTIVATED_MESSAGE, authApi, setUnauthorizedHandler } from "@/lib/api";
import { LoginInput, RegisterInput, User } from "@/lib/auth";

/** How often an open page checks whether its account has been deactivated. */
const ACTIVE_CHECK_MS = 10_000;

type AuthContextValue = {
  /** undefined while the session is being checked, null when logged out. */
  user: User | null | undefined;
  /** True when the app signed the person out because their account was deactivated. */
  deactivated: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [deactivated, setDeactivated] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    // Any API call that comes back 401 (expired session, deactivated account) logs the app out.
    setUnauthorizedHandler((message) => {
      setDeactivated(message === DEACTIVATED_MESSAGE);
      setUser(null);
    });
    // No session (or backend unreachable) → logged out; the login page surfaces API errors.
    authApi.me().then(setUser, () => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  // While someone is signed in, check regularly (and on returning to the tab) so a deactivated
  // account is signed out, and role or page-access changes show up, without clicking anything.
  // Network errors are ignored.
  useEffect(() => {
    if (userId === undefined) return;
    const abort = new AbortController(); // a late reply must not sign out the next person
    const check = () => {
      if (document.visibilityState !== "visible") return;
      authApi.me({ signal: abort.signal }, true).then(
        // Same account details → keep the old object so nothing re-renders.
        (u) => setUser((prev) => (prev && JSON.stringify(prev) === JSON.stringify(u) ? prev : u)),
        () => {},
      );
    };
    const timer = setInterval(check, ACTIVE_CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      abort.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [userId]);

  const login = useCallback(async (input: LoginInput) => {
    setDeactivated(false);
    const u = await authApi.login(input);
    setUser(u);
    return u;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const u = await authApi.register(input);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(() => ({ user, deactivated, login, register, logout }), [user, deactivated, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** For pages inside the app shell, where a user is guaranteed by the layout guard. */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error("useCurrentUser used outside an authenticated layout");
  return user;
}
