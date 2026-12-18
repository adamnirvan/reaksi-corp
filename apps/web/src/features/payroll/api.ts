import { api } from "@/lib/api";

export type PayrollDetailStatus = "UNPAID" | "PAID";

export interface PayrollWorker {
  id: string;
  name: string;
  phone?: string | null;
}

export interface PayrollDetailItem {
  id: string;
  payrollId: string;
  workerId: string;
  totalWorkDays: number;
  totalWage: string;
  totalOvertime: string;
  totalAmount: string;
  status: PayrollDetailStatus;
  paidAt: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  worker: PayrollWorker;
}

export interface PayrollProject {
  id: string;
  name: string;
}

export interface PayrollDetailSummary {
  workerCount: number;
  totalWorkDays: number;
  totalWage: number;
  totalOvertime: number;
  totalAmount: number;
}

export interface PayrollRecord {
  id: string;
  projectId: string;
  startDate: string;
  endDate: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  project: PayrollProject;
  details: PayrollDetailItem[];
  summary?: PayrollDetailSummary;
}

export interface PayrollSummary {
  payrollCount: number;
  totalPayroll: number;
  workerCount: number;
  totalWorkDays: number;
  totalWage: number;
  totalOvertime: number;
}

export interface PayrollFilterParams {
  projectId?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreatePayrollPayload {
  projectId: string;
  startDate: string;
  endDate: string;
}

function buildPayrollQuery(filters?: PayrollFilterParams): string {
  if (!filters) return "";
  const params = new URLSearchParams();
  if (filters.projectId) params.set("projectId", filters.projectId);
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const getPayrolls = (
  filters?: PayrollFilterParams,
  signal?: AbortSignal,
) => api<PayrollRecord[]>(`/payroll${buildPayrollQuery(filters)}`, { signal });

export const getPayrollSummary = (
  filters?: PayrollFilterParams,
  signal?: AbortSignal,
) =>
  api<PayrollSummary>(`/payroll/summary${buildPayrollQuery(filters)}`, {
    signal,
  });

export const getPayrollById = (id: string, signal?: AbortSignal) =>
  api<PayrollRecord>(`/payroll/${id}`, { signal });

export const createPayroll = (payload: CreatePayrollPayload) =>
  api<PayrollRecord>("/payroll", {
    method: "POST",
    body: JSON.stringify(payload),
  });
