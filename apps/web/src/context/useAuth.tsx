"use client"

import { isLocalMockup, mockToken, mockUser } from "@/mockup/mockApi";
import { authHeaders, backendUrl, updateUserPropertyAction } from '@/lib/apiClient';
import { getClientSessionId } from "@/lib/session";
import type { ActionAuth, AuthUserRecord, UserPropertyValue } from "@dashwise/types/sdk";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";

type AuthUser = AuthUserRecord;

const EMPTY_AUTH_USER: AuthUser = {};
export const COMMAND_BAR_OPEN_EVENT = "dashwise:open-command-bar";
export const AUTH_USER_UPDATED_EVENT = "dashwise:auth-user-updated";

function createUnauthorizedError() {
  const error = new Error("Unauthorized") as Error & { status: number; body: { error: string } };
  error.status = 401;
  error.body = { error: "Unauthorized" };
  return error;
}

export function useAuth() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser>(() => {
    try {
      if (isLocalMockup()) return { ...mockUser };
      const raw = typeof window !== "undefined" ? localStorage.getItem("dashwise_user") : null;
      return raw ? (JSON.parse(raw) as AuthUser) : EMPTY_AUTH_USER;
    } catch (e) {
      return EMPTY_AUTH_USER;
    }
  });

  const [token, setToken] = useState<string | null>(() => {
    try {
      if (isLocalMockup()) return mockToken;
      if (typeof window === "undefined") return null;

      const localToken = localStorage.getItem("dashwise_token");
      if (localToken) return localToken;

      const cookieToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('dashwise_token='))
        ?.split('=')[1];

      if (cookieToken) {
        localStorage.setItem("dashwise_token", cookieToken);
        return cookieToken;
      }

      return null;
    } catch (e) {
      return null;
    }
  });

  useEffect(() => {
    const syncStoredUser = () => {
      try {
        if (isLocalMockup()) { setUser({ ...mockUser }); return; }
        const raw = localStorage.getItem("dashwise_user");
        setUser(raw ? (JSON.parse(raw) as AuthUser) : EMPTY_AUTH_USER);
      } catch {
        setUser(EMPTY_AUTH_USER);
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === "dashwise_user") {
        syncStoredUser();
      }
      if (e.key === "dashwise_token") {
        setToken(e.newValue);
      }
    };

    window.addEventListener(AUTH_USER_UPDATED_EVENT, syncStoredUser);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(AUTH_USER_UPDATED_EVENT, syncStoredUser);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setAuth = useCallback((u: AuthUser | null, t?: string | null) => {
    try {
      if (isLocalMockup()) { if (u) Object.assign(mockUser, u); setUser(u ?? EMPTY_AUTH_USER); setToken(t ?? null); window.dispatchEvent(new Event(AUTH_USER_UPDATED_EVENT)); return; }
      if (u === null) {
        localStorage.removeItem("dashwise_user");
        setUser(EMPTY_AUTH_USER);
      } else {
        localStorage.setItem("dashwise_user", JSON.stringify(u));
        setUser(u);
      }

      if (t === undefined || t === null) {
        localStorage.removeItem("dashwise_token");
        setToken(null);
      } else {
        localStorage.setItem("dashwise_token", t);
        setToken(t);
      }

      window.dispatchEvent(new Event(AUTH_USER_UPDATED_EVENT));
    } catch (err) {
      // ignore storage errors
    }
  }, []);

  const setTokenOnly = useCallback((t?: string | null) => {
    try {
      if (t === undefined || t === null) {
        localStorage.removeItem("dashwise_token");
        setToken(null);
      } else {
        localStorage.setItem("dashwise_token", t);
        setToken(t);
      }
    } catch (err) {
      // ignore storage errors
    }
  }, []);

  const logout = useCallback(() => {
    if (token) {
      void fetch(backendUrl("/api/v1/auth/logout"), {
        method: "POST",
        headers: authHeaders({ token, sessionId: getClientSessionId() }),
      }).catch(() => undefined);
    }
    try {
      setAuth(null, null);

      if (typeof document !== "undefined") {
        document.cookie = "dashwise_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure";
        document.cookie = "dashwise_user=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure";
      }
      // The token is part of authenticated keys, but removing these entries as
      // well prevents stale data accumulating across repeated account changes.
      queryClient.removeQueries({ queryKey: ["api"] });
      queryClient.removeQueries({ predicate: (query) => Array.isArray(query.queryKey) && query.queryKey.includes(token) });
    } catch (err) {
      // ignore
    }
  }, [queryClient, setAuth, token]);

  const withAuth = useCallback(
    async <T,>(fn: (auth: ActionAuth) => Promise<T>, onUnauthorized?: () => void): Promise<T> => {
      if (!token) {
        onUnauthorized?.();
        throw createUnauthorizedError();
      }
      try {
        return await fn({ token, sessionId: getClientSessionId() });
      } catch (err: unknown) {
        if (typeof err === "object" && err !== null && "status" in err && (err as { status?: number }).status === 401) {
          onUnauthorized?.();
        }
        throw err;
      }
    },
    [token]
  );

  const redirectToLogin = useCallback(() => {
    logout();
    navigate("/auth/login", { replace: true });
  }, [logout, navigate]);

  const openCommandBar = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event(COMMAND_BAR_OPEN_EVENT));
    }
  }, []);

  const withAuthRedirect = useCallback(
    async <T,>(fn: (auth: ActionAuth) => Promise<T>): Promise<T> => {
      return withAuth(fn, redirectToLogin);
    },
    [redirectToLogin, withAuth]
  );

  const updateUserPropertyMutation = useMutation({
    mutationFn: async ({ propertyName, propertyValue }: { propertyName: string; propertyValue: UserPropertyValue }) =>
      withAuth((auth) => updateUserPropertyAction(auth, propertyName, propertyValue)),
    onSuccess: (updatedUser) => setAuth(updatedUser, token),
  });

  const updateUserProperty = useCallback(
    (propertyName: string, propertyValue: UserPropertyValue) =>
      updateUserPropertyMutation.mutateAsync({ propertyName, propertyValue }),
    [updateUserPropertyMutation],
  );

  const toggleTheme = useCallback(async () => {
    const appearance = (user?.appearancePreferences ?? {}) as Record<string, unknown>;
    const isDark = typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : appearance.themeMode === "dark";
    const nextMode = isDark ? "light" : "dark";

    await updateUserProperty("appearancePreferences", {
      ...appearance,
      themeMode: nextMode,
      frostedAppearance: nextMode,
    });
  }, [updateUserProperty, user?.appearancePreferences]);

  const toggleLinkTileLayout = useCallback(async () => {
    const appearance = (user?.appearancePreferences ?? {}) as Record<string, unknown>;
    const nextStyle = appearance.linkTileStyle === "compact" ? "default" : "compact";

    await updateUserProperty("appearancePreferences", {
      ...appearance,
      linkTileStyle: nextStyle,
    });
  }, [updateUserProperty, user?.appearancePreferences]);

  return {
    user,
    token,
    setAuth,
    setToken: setTokenOnly,
    logout,
    withAuth,
    withAuthRedirect,
    redirectToLogin,
    openCommandBar,
    updateUserProperty,
    toggleTheme,
    toggleLinkTileLayout,
  };
}


export default useAuth;
