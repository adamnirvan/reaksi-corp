"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { sessionUser, subscribeAuth, token } from "@/lib/api";
import { me, type User } from "./api";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  loggingOut: boolean;
  logout: () => void;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type SessionSnapshot = {
  hydrated: boolean;
  hasToken: boolean;
  rawUser: string | null;
  cachedUser: User | null;
};

const SERVER_SNAPSHOT: SessionSnapshot = {
  hydrated: false,
  hasToken: false,
  rawUser: null,
  cachedUser: null,
};

let lastSnapshot: SessionSnapshot = SERVER_SNAPSHOT;

function getClientSessionSnapshot(): SessionSnapshot {
  const hasToken = Boolean(token.get());
  const rawUser = hasToken ? sessionUser.getRaw() : null;

  if (
    lastSnapshot.hydrated &&
    lastSnapshot.hasToken === hasToken &&
    lastSnapshot.rawUser === rawUser
  ) {
    return lastSnapshot;
  }

  let cachedUser: User | null = null;
  if (rawUser) {
    try {
      cachedUser = JSON.parse(rawUser) as User;
    } catch {
      cachedUser = null;
    }
  }

  lastSnapshot = {
    hydrated: true,
    hasToken,
    rawUser,
    cachedUser,
  };

  return lastSnapshot;
}

function getServerSessionSnapshot(): SessionSnapshot {
  return SERVER_SNAPSHOT;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const snapshot = useSyncExternalStore(
    subscribeAuth,
    getClientSessionSnapshot,
    getServerSessionSnapshot,
  );
  const [verifiedUser, setVerifiedUser] = useState<User | null>(null);
  const [verifying, setVerifying] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    router.prefetch("/login");
  }, [router]);

  const refreshUser = useCallback(async () => {
    if (!token.get()) {
      setVerifiedUser(null);
      setVerifying(false);
      return;
    }

    try {
      const data = await me();
      setVerifiedUser(data);
    } catch {
      token.clear();
      setVerifiedUser(null);
    } finally {
      setVerifying(false);
    }
  }, []);

  useEffect(() => {
    if (!snapshot.hydrated) return;
    if (!snapshot.hasToken) return;

    let active = true;

    me()
      .then((data) => {
        if (!active) return;
        setVerifiedUser(data);
      })
      .catch(() => {
        token.clear();
        if (active) setVerifiedUser(null);
      })
      .finally(() => {
        if (active) setVerifying(false);
      });

    return () => {
      active = false;
    };
  }, [snapshot.hydrated, snapshot.hasToken]);

  const logout = useCallback(() => {
    setLoggingOut(true);
    token.clear();
    setVerifiedUser(null);
    router.replace("/login");
  }, [router]);

  const user = snapshot.hasToken
    ? (verifiedUser ?? snapshot.cachedUser)
    : null;
  const loading =
    !snapshot.hydrated || (snapshot.hasToken && !user && verifying);
  const effectiveLoggingOut = loggingOut && !snapshot.hasToken;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        loggingOut: effectiveLoggingOut,
        logout,
        refreshUser,
      }}
    >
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
