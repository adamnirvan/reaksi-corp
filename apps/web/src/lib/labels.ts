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
  ACTIVE: "border-g3/30 bg-gsoft text-g1",
  RETENTION: "border-brand/40 bg-osoft text-ink",
  COMPLETED: "border-line bg-surface text-mute",
};

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: "Hadir",
  ABSENT: "Tidak hadir",
  SICK: "Sakit",
  LEAVE: "Izin",
};

export const ATTENDANCE_STATUS_CLASSES: Record<AttendanceStatus, string> = {
  PRESENT: "bg-gsoft text-g1",
  ABSENT: "border border-brand/40 bg-osoft text-ink",
  SICK: "border border-brand/40 bg-osoft text-ink",
  LEAVE: "bg-surface text-mute",
};

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  MATERIAL: "Material",
  OPERATIONAL: "Operasional",
  TRANSPORTATION: "Transportasi",
  CONSUMPTION: "Konsumsi",
  MAINTENANCE: "Pemeliharaan",
  OTHER: "Lainnya",
};
