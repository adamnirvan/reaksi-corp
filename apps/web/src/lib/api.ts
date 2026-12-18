const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";
const KEY = "reaksi_token";

export const token = {
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(KEY)),
  set: (t: string) => localStorage.setItem(KEY, t),
  clear: () => localStorage.removeItem(KEY),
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
