import { api, token } from "@/lib/api";

export type User = {
  id: string;
  name?: string;
  email?: string;
  role: "DIRECTOR" | "SUPERVISOR" | string;
};

interface LoginResponse {
  accessToken?: string;
  access_token?: string;
  token?: string;
  user?: User;
}

export async function login(email: string, password: string) {
  const data = await api<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  const t = data.accessToken ?? data.access_token ?? data.token;
  if (!t) throw new Error("Token tidak ditemukan pada respons login");
  token.set(t);
  return data.user;
}

export const me = () => api<User>("/auth/me");
