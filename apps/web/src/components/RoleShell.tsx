"use client";

import { Suspense, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/user-context";
import { getNavForRole } from "@/config/navigation";

function SessionLoadingFallback({ label = "Memuat sesi..." }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-surface p-6">
      <div className="grid w-full max-w-xs gap-3 rounded-[14px] border border-line bg-white p-6 text-center">
        <div className="mx-auto h-8 w-24 animate-pulse rounded-lg bg-gsoft" />
        <p className="text-sm font-medium text-mute">{label}</p>
      </div>
    </div>
  );
}

function RoleShellInner({
  expectedRole,
  children,
}: {
  expectedRole?: "DIRECTOR" | "SUPERVISOR";
  children: React.ReactNode;
}) {
  const { user, loading, loggingOut, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const redirectedRef = useRef(false);

  useEffect(() => {
    if (loading || loggingOut) return;
    if (!user) {
      if (!redirectedRef.current) {
        redirectedRef.current = true;
        router.replace("/login");
      }
      return;
    }
    redirectedRef.current = false;
    if (expectedRole && user.role !== expectedRole) {
      router.replace("/dashboard");
    }
  }, [loading, loggingOut, user, expectedRole, router]);

  if (loggingOut) {
    return <SessionLoadingFallback label="Keluar dari sesi..." />;
  }

  if (loading || !user || (expectedRole && user.role !== expectedRole)) {
    return <SessionLoadingFallback />;
  }

  const menu = getNavForRole(user.role);

  return (
    <div className="grid min-h-screen md:grid-cols-[236px_1fr] print:block">
      <aside className="flex flex-wrap items-center gap-6 bg-g1 p-4 text-white md:flex-col md:items-stretch md:p-5 print:hidden">
        <Link
          href="/dashboard"
          className="w-28 rounded-[14px] p-1.5"
          style={{ backgroundColor: "#fff" }}
        >
          <Image
            src="/logo.png"
            alt="Reaksi Corp"
            width={5669}
            height={5669}
            className="block w-full"
          />
        </Link>

        <nav
          aria-label="Navigasi Utama"
          className="flex w-full gap-1 overflow-x-auto md:grid md:overflow-visible"
        >
          {menu.map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-g2 text-white shadow-[inset_3px_0_var(--color-brand)]"
                    : "text-[#cfe6d8] hover:bg-white/10"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="grid gap-0.5 text-sm md:mt-auto">
          <strong className="truncate">{user.name ?? user.email}</strong>
          <span className="text-xs opacity-70">{user.role}</span>

          <button
            type="button"
            onClick={logout}
            className="mt-2 cursor-pointer rounded-lg border border-white/35 p-2 text-xs font-semibold hover:bg-white/10"
          >
            Keluar
          </button>
        </div>
      </aside>

      <main className="min-w-0 p-5 md:p-8">{children}</main>
    </div>
  );
}

export function RoleShell({
  expectedRole,
  children,
}: {
  expectedRole?: "DIRECTOR" | "SUPERVISOR";
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<SessionLoadingFallback />}>
      <RoleShellInner expectedRole={expectedRole}>{children}</RoleShellInner>
    </Suspense>
  );
}

export function DirectorGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user && user.role !== "DIRECTOR") {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  if (loading || !user || user.role !== "DIRECTOR") {
    return (
      <div className="py-12 text-center text-sm text-mute">
        Memeriksa hak akses...
      </div>
    );
  }

  return <>{children}</>;
}
