import { api, sessionUser, token } from "@/lib/api";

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

type MeResponse = User & { sub?: string };

export async function login(email: string, password: string) {
  const data = await api<LoginResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  const t = data.accessToken ?? data.access_token ?? data.token;
  if (!t) throw new Error("Token tidak ditemukan pada respons login");
  token.set(t);
  if (data.user) {
    sessionUser.set(data.user);
  }
  return data.user;
}

export async function me(): Promise<User> {
  const data = await api<MeResponse>("/auth/me");
  const cached = sessionUser.get<User>();
  const merged: User = {
    id: data.id ?? data.sub ?? cached?.id ?? "",
    name: data.name ?? cached?.name,
    email: data.email ?? cached?.email,
    role: data.role,
  };
  sessionUser.set(merged);
  return merged;
}
