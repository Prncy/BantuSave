"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types";
import { HandCoins, Loader2 } from "lucide-react";

interface AuthGuardProps {
  children: React.ReactNode;
  /** When set, only users with this role may access the route. */
  requiredRole?: UserRole;
  /** Shorthand for requiredRole="PLATFORM_ADMIN". */
  adminOnly?: boolean;
}

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-muted/30">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-kwacha text-white">
        <HandCoins className="h-6 w-6" />
      </div>
      <Loader2 className="h-6 w-6 animate-spin text-kwacha" />
      <p className="text-sm text-muted-foreground">Loading your account…</p>
    </div>
  );
}

export default function AuthGuard({
  children,
  requiredRole,
  adminOnly = false,
}: AuthGuardProps) {
  const router = useRouter();
  const { user, loading, isAuthenticated } = useAuth();
  const roleRequired = adminOnly ? "PLATFORM_ADMIN" : requiredRole;

  React.useEffect(() => {
    if (loading) return;

    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    if (roleRequired && user?.role !== roleRequired) {
      router.replace("/dashboard");
    }
  }, [loading, isAuthenticated, user, roleRequired, router]);

  if (loading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return null;
  }

  if (roleRequired && user?.role !== roleRequired) {
    return null;
  }

  return <>{children}</>;
}
