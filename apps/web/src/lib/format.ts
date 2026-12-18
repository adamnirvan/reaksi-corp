import Decimal from "decimal.js";
import { format } from "date-fns";
import { id as idLocale } from "date-fns/locale";

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

/** Format numeric or Decimal string values as Indonesian Rupiah without float drift. */
export function idr(value: string | number | Decimal | null | undefined): string {
  if (value === null || value === undefined || value === "") return "Rp0";
  try {
    const d = value instanceof Decimal ? value : new Decimal(value);
    const rounded = d.toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    if (rounded.isInteger()) {
      return idrFormatter.format(BigInt(rounded.toFixed(0)));
    }
    return idrFormatter.format(rounded.toNumber());
  } catch {
    return "Rp0";
  }
}

/** Parse a date string (YYYY-MM-DD or ISO) into a local calendar Date without timezone day-shift. */
export function parseCalendarDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const datePart = value.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  return new Date(value);
}

/** Format a date in Indonesian locale using `dd MMM yyyy` by default. */
export function formatDate(
  value: string | Date | null | undefined,
  pattern = "dd MMM yyyy",
): string {
  if (!value) return "-";
  const parsed = parseCalendarDate(value);
  if (Number.isNaN(parsed.getTime())) return "-";
  return format(parsed, pattern, { locale: idLocale });
}

export function toDateParam(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export type AttendanceStatus = "PRESENT" | "ABSENT" | "SICK" | "LEAVE";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Hadir",
  ABSENT: "Alfa",
  SICK: "Sakit",
  LEAVE: "Izin / Cuti",
};

export type ExpenseCategory =
  | "MATERIAL"
  | "OPERATIONAL"
  | "TRANSPORTATION"
  | "CONSUMPTION"
  | "MAINTENANCE"
  | "OTHER";

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  MATERIAL: "Material",
  OPERATIONAL: "Operasional",
  TRANSPORTATION: "Transportasi",
  CONSUMPTION: "Konsumsi",
  MAINTENANCE: "Perawatan",
  OTHER: "Lainnya",
};

export type UserRole = "DIRECTOR" | "SUPERVISOR";

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  DIRECTOR: "Director",
  SUPERVISOR: "Supervisor",
};

export type PayrollStatus = "UNPAID" | "PAID";

export const PAYROLL_STATUS_LABELS: Record<PayrollStatus, string> = {
  UNPAID: "Belum Lunas",
  PAID: "Lunas",
};
