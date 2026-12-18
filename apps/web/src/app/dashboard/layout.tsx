"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheck,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Receipt,
  Users,
  Wallet,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { ThemeToggle } from "@/components/theme-toggle";
import { me, type User } from "@/features/auth/api";
import { UserContext } from "@/features/auth/user-context";
import { token } from "@/lib/api";
import { USER_ROLE_LABELS } from "@/lib/format";

const menu = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/projects", label: "Proyek", icon: FolderKanban },
  { href: "/dashboard/workers", label: "Pekerja", icon: Users },
  { href: "/dashboard/attendance", label: "Kehadiran", icon: CalendarCheck },
  { href: "/dashboard/daily-reports", label: "Laporan Harian", icon: ClipboardList },
  { href: "/dashboard/expenses", label: "Pengeluaran", icon: Receipt },
  { href: "/dashboard/payroll", label: "Payroll", icon: Wallet },
];

function DashboardLayoutInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User>();

  useEffect(() => {
    if (!token.get()) {
      router.replace("/login");
      return;
    }
    me()
      .then(setUser)
      .catch(() => {
        token.clear();
        router.replace("/login");
      });
  }, [router]);

  if (!user) {
    return (
      <div className="grid min-h-screen place-items-center bg-background p-6">
        <div className="grid w-full max-w-sm gap-3">
          <Skeleton className="h-10 w-40 justify-self-center rounded-xl" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4 justify-self-center" />
        </div>
      </div>
    );
  }

  const activeItem = menu.find((m) =>
    m.href === "/dashboard" ? pathname === m.href : pathname.startsWith(m.href),
  );
  const displayName = user.name ?? user.email;
  const initials = displayName
    .split(/[\s@]+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <UserContext.Provider value={user}>
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader className="p-4">
            <Link
              href="/dashboard"
              className="flex items-center gap-3 rounded-xl px-1 py-0.5 focus-visible:outline-none"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-xs ring-1 ring-border/50">
                <img
                  src="/logo.png"
                  alt="Logo Reaksi Corp"
                  className="size-full object-contain"
                />
              </div>
              <div className="grid min-w-0 leading-tight">
                <span className="truncate font-display text-lg font-semibold tracking-tight text-sidebar-foreground">
                  Reaksi Corp
                </span>
                <span className="truncate text-[11px] text-muted-foreground">
                  Manajemen Proyek
                </span>
              </div>
            </Link>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Menu Utama</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {menu.map((item) => {
                    const active =
                      item.href === "/dashboard"
                        ? pathname === item.href
                        : pathname.startsWith(item.href);
                    const Icon = item.icon;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          isActive={active}
                          className={
                            active
                              ? "border-l-[3px] border-l-orange bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground data-active:bg-primary data-active:text-primary-foreground"
                              : ""
                          }
                        >
                          <Link href={item.href}>
                            <Icon />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="p-3">
            <div className="flex items-center gap-2.5 rounded-lg border bg-card p-2.5">
              <Avatar className="size-8">
                <AvatarFallback className="bg-secondary text-xs font-semibold text-secondary-foreground">
                  {initials || "RC"}
                </AvatarFallback>
              </Avatar>
              <div className="grid min-w-0 flex-1 gap-0.5">
                <span className="truncate text-sm font-medium">{displayName}</span>
                <Badge variant="secondary" className="w-fit text-[10px]">
                  {USER_ROLE_LABELS[user.role] ?? user.role}
                </Badge>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full justify-start"
              onClick={() => {
                token.clear();
                router.replace("/login");
              }}
            >
              <LogOut className="mr-2 size-4" />
              Keluar
            </Button>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/80">
            <div className="flex items-center gap-2">
              <SidebarTrigger aria-label="Buka menu navigasi" />
              <Separator orientation="vertical" className="h-4" />
              <span className="font-medium text-sm">
                {activeItem?.label ?? "Reaksi Corp"}
              </span>
            </div>
            <ThemeToggle />
          </header>
          <div className="flex-1 p-4 md:p-6 lg:p-8">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </UserContext.Provider>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-background p-6">
          <div className="grid w-full max-w-sm gap-3">
            <Skeleton className="h-10 w-40 justify-self-center rounded-xl" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4 justify-self-center" />
          </div>
        </div>
      }
    >
      <DashboardLayoutInner>{children}</DashboardLayoutInner>
    </Suspense>
  );
}
