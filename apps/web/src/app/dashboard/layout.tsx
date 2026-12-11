"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { token } from "@/lib/api";
import { me, type User } from "@/features/auth/api";
import { UserContext } from "@/features/auth/user-context";

const menu = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/projects", label: "Proyek" },
  { href: "/dashboard/workers", label: "Pekerja" },
  { href: "/dashboard/attendance", label: "Kehadiran" },
  { href: "/dashboard/expenses", label: "Pengeluaran" },
  { href: "/dashboard/payroll", label: "Payroll" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User>();

  // Penjaga: kalau belum login / token tidak valid, kembali ke /login
  useEffect(() => {
    if (!token.get()) return router.replace("/login");
    me().then(setUser).catch(() => { token.clear(); router.replace("/login"); });
  }, [router]);

  if (!user) return <div className="grid min-h-screen place-items-center text-mute">Memuat…</div>;

  return (
    <UserContext.Provider value={user}>
      <div className="grid min-h-screen md:grid-cols-[230px_1fr]">
        <aside className="flex flex-wrap items-center gap-7 bg-g1 p-4 text-white md:flex-col md:items-stretch md:p-5">
          <div className="w-28 rounded-[14px] bg-white p-1.5">
            <img src="/logo.png" alt="Reaksi Corp" className="block w-full" />
          </div>
          <nav className="flex w-full gap-1 overflow-x-auto md:grid md:overflow-visible">
            {menu.map(m => {
              const active = m.href === "/dashboard" ? pathname === m.href : pathname.startsWith(m.href);
              return (
                <Link key={m.href} href={m.href}
                  className={`rounded-lg px-3 py-2.5 whitespace-nowrap ${active ? "bg-g2 text-white shadow-[inset_3px_0_var(--color-brand)]" : "text-[#cfe6d8] hover:bg-white/10"}`}>
                  {m.label}
                </Link>
              );
            })}
          </nav>
          <div className="grid gap-0.5 text-sm md:mt-auto">
            <strong>{user.name ?? user.email}</strong>
            <span className="text-xs opacity-70">{user.role}</span>
            <button onClick={() => { token.clear(); router.replace("/login"); }}
              className="mt-2 cursor-pointer rounded-lg border border-white/35 p-2 hover:bg-white/10">Keluar</button>
          </div>
        </aside>
        <main className="p-5 md:p-8">{children}</main>
      </div>
    </UserContext.Provider>
  );
}
