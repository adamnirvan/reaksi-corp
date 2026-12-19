import type { ProjectStatus } from "@/features/projects/api";
import type {
  AttendanceStatus,
  ExpenseCategory,
} from "@/features/operations/api";

export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  ACTIVE: "Aktif",
  RETENTION: "Masa Retensi",
  COMPLETED: "Selesai",
};

export const PROJECT_STATUS_CLASSES: Record<ProjectStatus, string> = {
  ACTIVE: "border border-g1/25 bg-gsoft text-g1",
  RETENTION: "border border-brand/35 bg-osoft text-brand-dark dark:text-brand",
  COMPLETED: "border border-line bg-surface text-mute",
};

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: "Hadir",
  ABSENT: "Tidak hadir",
  SICK: "Sakit",
  LEAVE: "Izin",
};

export const ATTENDANCE_STATUS_CLASSES: Record<AttendanceStatus, string> = {
  PRESENT: "border border-g1/25 bg-gsoft text-g1",
  ABSENT:
    "border border-red-200 bg-red-50 text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300",
  SICK: "border border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
  LEAVE: "border border-line bg-surface text-mute",
};

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  MATERIAL: "Material",
  OPERATIONAL: "Operasional",
  TRANSPORTATION: "Transportasi",
  CONSUMPTION: "Konsumsi",
  MAINTENANCE: "Pemeliharaan",
  OTHER: "Lainnya",
};
