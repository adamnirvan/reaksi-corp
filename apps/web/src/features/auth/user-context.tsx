"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { token } from "@/lib/api";
import { me, type User } from "./api";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  async function refreshUser() {
    const currentToken = token.get();

    if (!currentToken) {
      setUser(null);
      return;
    }

    try {
      const data = await me();

      setUser({
        ...data,
        id: data.id ?? (data as User & { sub?: string }).sub ?? "",
      });
    } catch {
      token.clear();
      setUser(null);
    }
  }

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        if (!token.get()) return;

        const data = await me();

        if (active) {
          setUser({
            ...data,
            id: data.id ?? (data as User & { sub?: string }).sub ?? "",
          });
        }
      } catch {
        token.clear();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, []);

  function logout() {
    token.clear();
    setUser(null);
    router.replace("/login");
  }

  return (
    <AuthContext.Provider value={{ user, loading, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth harus digunakan di dalam AuthProvider");
  }

  return context;
}

export function useUser() {
  return useAuth().user;
}
