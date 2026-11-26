const ACCESS_TOKEN_KEY = "drivenow_access_token";
const REFRESH_TOKEN_KEY = "drivenow_refresh_token";

const AUTH_API_URL = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api"}/auth`;

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setStoredTokens(accessToken: string, refreshToken?: string): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  if (refreshToken) {
    sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  }
  window.dispatchEvent(new CustomEvent("drivenow_token_refreshed", { detail: { accessToken } }));
}

export function clearStoredTokens(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  window.dispatchEvent(new CustomEvent("drivenow_session_expired"));
}

let refreshPromise: Promise<string | null> | null = null;

export async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;

  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    return null;
  }

  // Deduplicate concurrent refresh requests to avoid race conditions and token rotation issues
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${AUTH_API_URL}/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        clearStoredTokens();
        return null;
      }

      const result = await response.json();
      if (!result.success || !result.data?.accessToken) {
        clearStoredTokens();
        return null;
      }

      const { accessToken, refreshToken: newRefreshToken } = result.data;
      setStoredTokens(accessToken, newRefreshToken);
      return accessToken;
    } catch (err) {
      console.error("Failed to refresh access token:", err);
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

/**
 * Enhanced fetch wrapper that attaches Authorization header and automatically
 * refreshes the token on 401s, retrying the request once.
 */
export async function fetchWithAuth(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  let token = getStoredAccessToken();

  const headers = new Headers(init.headers || {});
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response = await fetch(input, { ...init, headers });

  if (response.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      headers.set("Authorization", `Bearer ${newToken}`);
      response = await fetch(input, { ...init, headers });
    }
  }

  return response;
}
