import { api, token } from "@/lib/api";

export type User = { id: string; name?: string; email?: string; role: "DIRECTOR" | "SUPERVISOR" | string };

// Sesuaikan field body dengan DTO backend (email/username) bila berbeda.
export async function login(email: string, password: string) {
  const data = await api<any>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  const t = data.accessToken ?? data.access_token ?? data.token;
  if (!t) throw new Error("Token tidak ditemukan pada respons login");
  token.set(t);
  return data.user as User | undefined;
}
export const me = () => api<User>("/auth/me");
