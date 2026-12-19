const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";
const KEY = "reaksi_token";
const USER_KEY = "reaksi_user";

const authListeners = new Set<() => void>();

function notifyAuthChange() {
  for (const listener of authListeners) {
    listener();
  }
}

export function subscribeAuth(listener: () => void) {
  authListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === KEY || event.key === USER_KEY) {
      listener();
    }
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    authListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export const token = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(KEY)),
  set: (t: string) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(KEY, t);
    notifyAuthChange();
  },
  clear: () => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(KEY);
    localStorage.removeItem(USER_KEY);
    notifyAuthChange();
  },
};

export const sessionUser = {
  getRaw: () =>
    typeof window === "undefined" ? null : localStorage.getItem(USER_KEY),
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
    notifyAuthChange();
  },
  clear: () => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(USER_KEY);
    notifyAuthChange();
  },
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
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
    data?: T;
  };
  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !path.startsWith("/auth/login")
    ) {
      token.clear();
      if (window.location.pathname !== "/login") {
        window.location.replace("/login");
      }
    }
    const m = Array.isArray(body?.message)
      ? body.message.join(", ")
      : body?.message;
    throw new ApiError(res.status, m || "Terjadi kesalahan pada server");
  }
  return (body?.data ?? body) as T;
}

export const idr = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
