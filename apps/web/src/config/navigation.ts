export type UserRole = "DIRECTOR" | "SUPERVISOR";

export interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

export const DIRECTOR_NAV: NavItem[] = [
  { href: "/dashboard", label: "Ringkasan", exact: true },
  { href: "/dashboard/projects", label: "Proyek" },
  { href: "/dashboard/workers", label: "Pekerja" },
  { href: "/dashboard/supervisors", label: "Supervisor" },
  { href: "/dashboard/payroll", label: "Penggajian" },
];

export const SUPERVISOR_NAV: NavItem[] = [
  { href: "/dashboard", label: "Ringkasan", exact: true },
  { href: "/dashboard/projects", label: "Proyek Saya" },
];

export function getNavForRole(role: string): NavItem[] {
  return role === "DIRECTOR" ? DIRECTOR_NAV : SUPERVISOR_NAV;
}
