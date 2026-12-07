"use client";

import { useCallback, useEffect, useState } from "react";
import { clearStoredTokens, getStoredAccessToken, refreshAccessToken } from "@/lib/auth";

const API_URL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"}/auth`;

type AuthUser = {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  role: "customer" | "dealer" | "admin";
};

type ProfileResponse = {
  success: boolean;
  message?: string;
  data?: { user: AuthUser };
};

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      let token = getStoredAccessToken();
      if (!token) {
        // Try refreshing if we have a refresh token
        token = await refreshAccessToken();
      }

      if (!token) {
        setUser(null);
        return;
      }

      let response = await fetch(`${API_URL}/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // If token expired, attempt automatic silent refresh and retry once
      if (response.status === 401) {
        const newToken = await refreshAccessToken();
        if (newToken) {
          response = await fetch(`${API_URL}/me`, {
            headers: { Authorization: `Bearer ${newToken}` },
          });
        }
      }

      const result = (await response.json()) as ProfileResponse;

      if (!response.ok || !result.success || !result.data?.user) {
        throw new Error(result.message ?? "Unable to load your account.");
      }

      setUser(result.data.user);
    } catch (caughtError) {
      console.error("Error loading authenticated user:", caughtError);
      setUser(null);
      setError(caughtError instanceof Error ? caughtError.message : "Unable to load your account.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(refetch);
  }, [refetch]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === "drivenow_access_token") {
        void refetch();
      }
    };

    const handleCustomTokenRefresh = () => {
      void refetch();
    };

    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("drivenow_token_refreshed", handleCustomTokenRefresh);
    window.addEventListener("drivenow_session_expired", handleSessionExpired);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("drivenow_token_refreshed", handleCustomTokenRefresh);
      window.removeEventListener("drivenow_session_expired", handleSessionExpired);
    };
  }, [refetch]);

  return { user, role: user?.role ?? null, isLoading, error, refetch };
}
