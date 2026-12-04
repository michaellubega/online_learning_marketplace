const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "https://learning-marketplace-api-v2.onrender.com/api/v1").replace(/\/$/, "");

export function getAccessToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem("olm_access");
}

export function saveTokens(access: string, refresh: string) {
  window.localStorage.setItem("olm_access", access);
  window.localStorage.setItem("olm_refresh", refresh);
}

export function clearTokens() {
  window.localStorage.removeItem("olm_access");
  window.localStorage.removeItem("olm_refresh");
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, authenticated = false): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && options.body) headers.set("Content-Type", "application/json");
  if (authenticated) {
    const token = getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
    ...options, headers, cache: "no-store",
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload.detail || Object.values(payload).flat().join(" ") || "Request failed. Please try again.";
    throw new Error(String(detail));
  }
  return payload as T;
}
