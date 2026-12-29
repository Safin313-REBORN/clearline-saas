"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, setAccessToken, silentRefresh } from "@/lib/api";
import { SESSION_HINT_KEY } from "@/lib/constants";
import type { ApiUser, AuthTokenResponse } from "@/types/api";

function setSessionHint(active: boolean) {
  if (typeof window === "undefined") return;
  try {
    if (active) window.localStorage.setItem(SESSION_HINT_KEY, "1");
    else window.localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // ignore storage restrictions
  }
}

function hasSessionHint(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SESSION_HINT_KEY) === "1";
  } catch {
    return false;
  }
}

interface AuthContextValue {
  user: ApiUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<ApiUser>;
  register: (payload: {
    email: string;
    password: string;
    full_name: string;
    currency?: string;
  }) => Promise<ApiUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<ApiUser | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const syncSessionUser = useCallback((nextUser: ApiUser | null): ApiUser | null => {
    setUser(nextUser);
    setSessionHint(Boolean(nextUser));
    return nextUser;
  }, []);

  const applySession = useCallback(
    (data: AuthTokenResponse): ApiUser => {
      setAccessToken(data.access_token);
      syncSessionUser(data.user);
      return data.user;
    },
    [syncSessionUser]
  );

  useEffect(() => {
    let active = true;
    const path = typeof window !== "undefined" ? window.location.pathname : "/";
    if (path === "/" || !hasSessionHint()) {
      setIsLoading(false);
      return;
    }
    (async () => {
      const refreshed = await silentRefresh();
      if (!active) return;
      syncSessionUser(refreshed?.user ?? null);
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [syncSessionUser]);

  const postAuth = useCallback(
    async <T extends AuthTokenResponse = AuthTokenResponse>(
      path: string,
      body: Record<string, unknown>
    ): Promise<ApiUser> => {
      const data = await apiFetch<T>(path, {
        method: "POST",
        skipAuth: true,
        skipRefresh: true,
        body: JSON.stringify(body),
      });
      return applySession(data);
    },
    [applySession]
  );

  const login = useCallback(
    (email: string, password: string) => postAuth("/api/v1/auth/login", { email, password }),
    [postAuth]
  );

  const register = useCallback(
    (payload: { email: string; password: string; full_name: string; currency?: string }) =>
      postAuth("/api/v1/auth/register", { currency: "USD", ...payload }),
    [postAuth]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/v1/auth/logout", {
        method: "POST",
        skipRefresh: true,
      });
    } catch {
      // ignore network errors during sign out
    }
    setAccessToken(null);
    setSessionHint(false);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiFetch<ApiUser>("/api/v1/auth/me");
      return syncSessionUser(me);
    } catch {
      return syncSessionUser(null);
    }
  }, [syncSessionUser]);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
