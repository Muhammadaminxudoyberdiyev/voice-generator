import { useAuthStore } from "@/features/auth/authStore";
import type { AppErrorBody } from "@/types/api";

export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ??
  "http://localhost:8000/api/v1";

export class ApiError extends Error {
  status: number;
  code: string;
  details: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details: Record<string, unknown> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  skipAuthRetry?: boolean;
}

let refreshPromise: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (!response.ok) {
          return false;
        }
        const data = (await response.json()) as { access_token: string };
        useAuthStore.getState().setToken(data.access_token);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function toApiError(response: Response): Promise<ApiError> {
  let code = "http_error";
  let message = response.statusText || "Xatolik";
  let details: Record<string, unknown> = {};
  try {
    const body = (await response.json()) as AppErrorBody;
    if (body?.error) {
      code = body.error.code ?? code;
      message = body.error.message ?? message;
      details = body.error.details ?? details;
    }
  } catch {
    // JSON bo'lmagan javob (proxy xatosi va h.k.)
  }
  return new ApiError(response.status, code, message, details);
}

export async function request(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }

  const token = useAuthStore.getState().accessToken;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") {
      throw error;
    }
    throw new ApiError(0, "network", "Server bilan aloqa yo'q");
  }

  if (response.status === 401 && !options.skipAuthRetry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return request(path, init, { skipAuthRetry: true });
    }
    useAuthStore.getState().clear();
    window.dispatchEvent(new Event("auth:expired"));
  }

  return response;
}

export async function apiJson<T>(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<T> {
  const response = await request(path, init, options);
  if (!response.ok) {
    throw await toApiError(response);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiBlob(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {},
): Promise<Blob> {
  const response = await request(path, init, options);
  if (!response.ok) {
    throw await toApiError(response);
  }
  return response.blob();
}

export function isAbortError(error: unknown): boolean {
  return (error as Error)?.name === "AbortError";
}

export function errorMessage(error: unknown): string {
  const fallback = "Kutilmagan xatolik yuz berdi. Qayta urinib ko'ring.";
  if (error instanceof ApiError) {
    const map: Record<string, string> = {
      invalid_credentials: "Email yoki parol noto'g'ri.",
      forbidden: "Bu amal uchun ruxsat yo'q.",
      quota_exceeded: "Kunlik belgi limiti tugadi. Ertaga qayta urinib ko'ring.",
      rate_limited: "Juda ko'p so'rov. Bir daqiqadan so'ng qayta urinib ko'ring.",
      tts_unavailable:
        "TTS xizmati vaqtincha ishlamayapti. Keyinroq urinib ko'ring.",
      validation_error: "Kiritilgan ma'lumotlar noto'g'ri.",
      not_found: "Ma'lumot topilmadi.",
      network: "Server bilan aloqa yo'q. Internetni tekshiring.",
      internal_error: "Serverda ichki xatolik. Keyinroq urinib ko'ring.",
    };
    return map[error.code] ?? error.message ?? fallback;
  }
  return fallback;
}
