import { api, storedUser, token } from "@/lib/api";
import type { UserRole } from "@/lib/format";
import type { components } from "@/types/api";

export type LoginDto = components["schemas"]["LoginDto"];
export type LoginResponseDto = components["schemas"]["LoginResponseDto"];

export type User = {
  id: string;
  name?: string;
  email: string;
  role: UserRole;
};

type MeResponse = {
  id?: string;
  sub?: string;
  name?: string;
  email: string;
  role: UserRole;
};

export async function login(email: string, password: string): Promise<User> {
  const payload: LoginDto = { email, password };
  const data = await api<LoginResponseDto>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!data.accessToken) {
    throw new Error("Token tidak ditemukan pada respons login");
  }
  token.set(data.accessToken);
  const user: User = {
    id: data.user.id,
    name: data.user.name,
    email: data.user.email,
    role: data.user.role,
  };
  storedUser.set(user);
  return user;
}

export async function me(): Promise<User> {
  const profile = await api<MeResponse>("/auth/me");
  const cached = storedUser.get<User>();
  const resolved: User = {
    id: profile.id ?? profile.sub ?? cached?.id ?? "",
    name: profile.name ?? cached?.name,
    email: profile.email ?? cached?.email ?? "",
    role: profile.role,
  };
  storedUser.set(resolved);
  return resolved;
}
