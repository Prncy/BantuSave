"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { User } from "@/types";
import {
  authService,
  type LoginPayload,
  type RegisterPayload,
} from "@/lib/api/services";
import { ApiError } from "@/lib/api/client";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refreshUser = React.useCallback(async (): Promise<User | null> => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      return currentUser;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  React.useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, [refreshUser]);

  const login = React.useCallback(
    async (payload: LoginPayload) => {
      const data = await authService.login(payload);
      setUser(data.user);
      router.push("/dashboard");
    },
    [router]
  );

  const register = React.useCallback(
    async (payload: RegisterPayload) => {
      const data = await authService.register(payload);
      setUser(data.user);
      router.push("/dashboard");
    },
    [router]
  );

  const logout = React.useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      router.push("/login");
    }
  }, [router]);

  const value = React.useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isAuthenticated: user !== null,
      login,
      register,
      logout,
      refreshUser,
      setUser,
    }),
    [user, loading, login, register, logout, refreshUser, setUser]
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = React.useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

/** Extract user-friendly validation/API errors from ApiError. */
export function getAuthErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.errors) {
      const firstField = Object.values(error.errors)[0];
      if (firstField?.[0]) {
        return firstField[0];
      }
    }
    if (error.message && !error.message.includes("stack")) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function getAuthFieldErrors(
  error: unknown
): Record<string, string[]> | undefined {
  if (error instanceof ApiError && error.errors) {
    return error.errors;
  }
  return undefined;
}
