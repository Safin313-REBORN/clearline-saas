"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, setAccessToken, silentRefresh } from "@/lib/api";
import type { ApiUser, AuthTokenResponse } from "@/types/api";

const SESSION_HINT_KEY = "clearline_has_session";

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

  useEffect(() => {
    let active = true;
    const path = typeof window !== "undefined" ? window.location.pathname : "/";
    // Only attempt silent refresh when a session hint exists or user directly opens /app
    if (path === "/" || !hasSessionHint()) {
      setIsLoading(false);
      return;
    }
    (async () => {
      const refreshed = await silentRefresh();
      if (!active) return;
      if (refreshed?.user) {
        setUser(refreshed.user);
        setSessionHint(true);
      } else {
        setUser(null);
        setSessionHint(false);
      }
      setIsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<AuthTokenResponse>("/api/v1/auth/login", {
      method: "POST",
      skipAuth: true,
      skipRefresh: true,
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(data.access_token);
    setSessionHint(true);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: { email: string; password: string; full_name: string; currency?: string }) => {
      const data = await apiFetch<AuthTokenResponse>("/api/v1/auth/register", {
        method: "POST",
        skipAuth: true,
        skipRefresh: true,
        body: JSON.stringify({ currency: "USD", ...payload }),
      });
      setAccessToken(data.access_token);
      setSessionHint(true);
      setUser(data.user);
      return data.user;
    },
    []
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
      setUser(me);
      return me;
    } catch {
      setUser(null);
      setSessionHint(false);
      return null;
    }
  }, []);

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
