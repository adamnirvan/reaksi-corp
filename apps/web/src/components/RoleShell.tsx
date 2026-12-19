"use client";

import { Suspense, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/user-context";
import { getNavForRole } from "@/config/navigation";
import {
  IconDashboard,
  IconFolder,
  IconLogOut,
  IconShieldUser,
  IconUsers,
  IconWallet,
} from "@/components/Icons";
import { ThemeToggle } from "@/components/ThemeToggle";

function renderNavIcon(href: string) {
  switch (href) {
    case "/dashboard":
      return <IconDashboard className="h-4 w-4 shrink-0" />;
    case "/dashboard/projects":
      return <IconFolder className="h-4 w-4 shrink-0" />;
    case "/dashboard/workers":
      return <IconUsers className="h-4 w-4 shrink-0" />;
    case "/dashboard/supervisors":
      return <IconShieldUser className="h-4 w-4 shrink-0" />;
    case "/dashboard/payroll":
      return <IconWallet className="h-4 w-4 shrink-0" />;
    default:
      return null;
  }
}

function SessionLoadingFallback({ label = "Memuat sesi..." }: { label?: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-surface p-6">
      <div className="grid w-full max-w-xs gap-3 rounded-[14px] border border-line bg-card p-6 text-center shadow-xs">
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
      <aside className="flex flex-wrap items-center gap-4 border-b border-white/10 bg-sidebar p-4 text-white md:flex-col md:items-stretch md:gap-6 md:border-r md:border-b-0 md:p-5 print:hidden">
        <div className="flex w-full items-center justify-between gap-3 md:block">
          <Link
            href="/dashboard"
            className="block w-28 rounded-[14px] p-1.5 shadow-xs"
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

          <ThemeToggle variant="compact" className="md:hidden" />
        </div>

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
                className={`inline-flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                  active
                    ? "bg-sidebar-active text-white shadow-[inset_3px_0_var(--color-brand)]"
                    : "text-[#cfe6d8] hover:bg-white/10 hover:text-white"
                }`}
              >
                {renderNavIcon(item.href)}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="grid w-full gap-2 border-t border-white/10 pt-4 text-sm md:mt-auto">
          <div className="grid gap-0.5">
            <strong className="truncate">{user.name ?? user.email}</strong>
            <span className="text-xs text-[#cfe6d8]/75">{user.role}</span>
          </div>

          <ThemeToggle variant="sidebar" className="hidden md:flex" />

          <button
            type="button"
            onClick={logout}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/25 px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            <IconLogOut className="h-4 w-4" />
            <span>Keluar</span>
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
