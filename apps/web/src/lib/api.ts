import { toast } from "sonner";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";
const KEY = "reaksi_token";
const USER_KEY = "reaksi_user";

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export const token = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(KEY)),
  set: (t: string) => localStorage.setItem(KEY, t),
  clear: () => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(KEY);
    localStorage.removeItem(USER_KEY);
  },
};

export const storedUser = {
  get: <T,>(): T | null => {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  },
  set: (user: unknown) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public rawMessage?: string | string[],
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const t = token.get();
  const res = await fetch(BASE + path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
      ...init.headers,
    },
  });

  const body = (await res.json().catch(() => ({}))) as {
    message?: string | string[];
  };

  if (!res.ok) {
    const raw = body?.message;
    const message = Array.isArray(raw)
      ? raw.join(", ")
      : raw || "Terjadi kesalahan pada server";

    if (res.status === 401 && !path.startsWith("/auth/login")) {
      token.clear();
      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        if (unauthorizedHandler) {
          unauthorizedHandler();
        } else {
          window.location.replace("/login");
        }
      }
    }

    throw new ApiError(res.status, message, raw);
  }

  return body as T;
}

export function showApiError(error: unknown, fallback = "Terjadi kesalahan") {
  if (error instanceof ApiError) {
    if (error.status === 403) {
      toast.error("Akses ditolak (403)", {
        description: error.message,
      });
      return;
    }
    toast.error(error.message);
    return;
  }
  if (error instanceof Error) {
    toast.error(error.message || fallback);
    return;
  }
  toast.error(fallback);
}
