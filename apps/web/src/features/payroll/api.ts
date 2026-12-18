import { api } from "@/lib/api";
import type { PayrollStatus, UserRole } from "@/lib/format";
import type { components } from "@/types/api";

/**
 * Aturan peran sementara: hanya Director yang dapat membuat payroll dan
 * menandai pembayaran pekerja lunas. Disimpan terpusat agar mudah diubah.
 */
export const canManagePayroll = (role?: UserRole | string) => role === "DIRECTOR";

export type CreatePayrollInput = components["schemas"]["CreatePayrollDto"];

export type PayrollWorkerSummary = {
  id: string;
  name: string;
  phone?: string | null;
};

export type PayrollDetailItem = {
  id: string;
  totalWorkDays: number;
  totalWage: string;
  totalOvertime: string;
  totalAmount: string;
  status: PayrollStatus;
  paidAt?: string | null;
  note?: string | null;
  payrollId: string;
  workerId: string;
  createdAt: string;
  updatedAt: string;
  worker?: PayrollWorkerSummary;
};

export type PayrollItem = {
  id: string;
  startDate: string;
  endDate: string;
  projectId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  project?: {
    id: string;
    name: string;
  };
  details: PayrollDetailItem[];
};

export type PayrollDetailResponse = PayrollItem;

export type MarkPaidResponse = PayrollDetailItem & {
  payroll?: {
    id: string;
    startDate: string;
    endDate: string;
  };
};

export function getPayrolls() {
  return api<PayrollItem[]>("/payroll");
}

export function getPayroll(id: string) {
  return api<PayrollDetailResponse>(`/payroll/${id}`);
}

export function createPayroll(input: CreatePayrollInput) {
  return api<PayrollDetailResponse>("/payroll", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function markPayrollDetailPaid(payrollId: string, detailId: string) {
  return api<MarkPaidResponse>(`/payroll/${payrollId}/details/${detailId}/pay`, {
    method: "PATCH",
  });
}
