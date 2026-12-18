import { api } from "@/lib/api";

export type Worker = {
  id: string;
  name: string;
  phone: string | null;
  isActive: boolean;
  defaultJobTitle: string | null;
  defaultDailyWage: string;
};

export type AttendanceStatus = "PRESENT" | "ABSENT" | "SICK" | "LEAVE";

export type AttendanceRecordItem = {
  id: string;
  date: string;
  status: AttendanceStatus;
  jobTitle: string | null;
  dailyWage: string;
  overtimeHours: string;
  overtimeAmount: string;
  workerId: string;
  projectId: string;
  worker?: {
    id: string;
    name: string;
  };
};

export type CreateDailyAttendancePayload = {
  projectId: string;
  date: string;
  records: Array<{
    workerId: string;
    status: AttendanceStatus;
    jobTitle?: string;
    dailyWage: string;
    overtimeHours: string;
    overtimeAmount: string;
  }>;
};

export type ExpenseCategory =
  | "MATERIAL"
  | "OPERATIONAL"
  | "TRANSPORTATION"
  | "CONSUMPTION"
  | "MAINTENANCE"
  | "OTHER";

export type ExpenseRecordItem = {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  referenceNumber: string | null;
  projectId: string;
};

export type CreateDailyExpensePayload = {
  projectId: string;
  date: string;
  records: Array<{
    category: ExpenseCategory;
    description: string;
    amount: string;
    referenceNumber?: string;
  }>;
};

export const getWorkers = () => api<Worker[]>("/workers");

export interface CreateWorkerPayload {
  name: string;
  phone?: string;
  defaultJobTitle?: string;
  defaultDailyWage?: string;
}

export interface UpdateWorkerPayload {
  name?: string;
  phone?: string | null;
  defaultJobTitle?: string | null;
  defaultDailyWage?: string;
  isActive?: boolean;
}

export const createWorker = (payload: CreateWorkerPayload) =>
  api<Worker>("/workers", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const updateWorker = (id: string, payload: UpdateWorkerPayload) =>
  api<Worker>(`/workers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });

export interface CreateSupervisorPayload {
  name: string;
  email: string;
  password: string;
}

export interface SupervisorRecord {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
}

export const createSupervisor = (payload: CreateSupervisorPayload) =>
  api<SupervisorRecord>("/users/supervisors", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const getAttendances = (projectId: string, date?: string) => {
  const params = new URLSearchParams({ projectId });
  if (date) params.set("date", date);
  return api<AttendanceRecordItem[]>(`/attendance?${params.toString()}`);
};

export const createDailyAttendance = (payload: CreateDailyAttendancePayload) =>
  api("/attendance", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const getExpenses = (projectId: string, date?: string) => {
  const params = new URLSearchParams({ projectId });
  if (date) params.set("date", date);
  return api<ExpenseRecordItem[]>(`/expenses?${params.toString()}`);
};

export const createDailyExpense = (payload: CreateDailyExpensePayload) =>
  api("/expenses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
