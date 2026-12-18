"use client";

import { AuthProvider } from "@/features/auth/user-context";
import { RoleShell } from "@/components/RoleShell";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <RoleShell>{children}</RoleShell>
    </AuthProvider>
  );
}
