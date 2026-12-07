import { useAuthStore } from "@/features/auth/authStore";
import { API_URL, apiJson } from "@/lib/apiClient";
import type { RegisterConfig, TokenResponse } from "@/types/api";

export async function fetchAuthConfig(): Promise<RegisterConfig> {
  return apiJson<RegisterConfig>("/auth/config", {}, { skipAuthRetry: true });
}

export async function login(email: string, password: string): Promise<void> {
  const data = await apiJson<TokenResponse>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
    { skipAuthRetry: true },
  );
  useAuthStore.getState().setToken(data.access_token);
}

export async function register(
  email: string,
  password: string,
  inviteCode: string,
): Promise<void> {
  const data = await apiJson<TokenResponse>(
    "/auth/register",
    {
      method: "POST",
      body: JSON.stringify({
        email,
        password,
        invite_code: inviteCode,
      }),
    },
    { skipAuthRetry: true },
  );
  useAuthStore.getState().setToken(data.access_token);
}

let restorePromise: Promise<boolean> | null = null;

export function restoreSession(): Promise<boolean> {
  // StrictMode effektni ikki marta ishga tushirsa ham faqat bitta refresh
  // so'rovi yuboriladi. Aks holda token rotatsiyasi bir-biriga xalal beradi.
  if (!restorePromise) {
    restorePromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (!response.ok) {
          useAuthStore.getState().clear();
          return false;
        }
        const data = (await response.json()) as TokenResponse;
        useAuthStore.getState().setToken(data.access_token);
        return true;
      } catch {
        useAuthStore.getState().clear();
        return false;
      }
    })().finally(() => {
      restorePromise = null;
    });
  }
  return restorePromise;
}

export async function logout(): Promise<void> {
  try {
    await apiJson<void>("/auth/logout", { method: "POST" });
  } finally {
    useAuthStore.getState().clear();
  }
}
