import { api } from "@/lib/api";

export type ProjectSupervisor = {
  id: string;
  name: string;
  email: string;
};

export type Project = {
  id: string;
  name: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  contractValue: string;
  initialCapital: string;
  retentionRate: string;
  warrantyDuration: number;
  status: "ACTIVE" | "RETENTION" | "COMPLETED";
  retentionStartedAt?: string | null;
  retentionEndsAt?: string | null;
  completedAt?: string | null;
  supervisor: ProjectSupervisor;
};

export type Worker = {
  id: string;
  name: string;
  phone: string | null;
  isActive: boolean;
  defaultJobTitle: string | null;
  defaultDailyWage: string;
  createdAt: string;
  updatedAt: string;
};

export type CashflowTransaction = {
  id: string;
  date: string;
  type: string;
  direction: "IN" | "OUT";
  description: string;
  amount: string;
};

export type CashflowResponse = {
  project: {
    id: string;
    name: string;
    contractValue: string;
  };
  period: {
    startDate: string;
    endDate: string;
  };
  summary: {
    initialCapital: string;
    openingBalance: string;
    totalIncome: string;
    totalExpenses: string;
    totalExpenseRecords: string;
    closingBalance: string;
    unpaidPayroll: string;
    unpaidPayrollCount: number;
  };
  transactions: CashflowTransaction[];
};

export type ProjectRiskLevel = "WARNING" | "OVER_BUDGET";

export type ProjectAtRisk = {
  projectId: string;
  projectName: string;
  contractValue: number;
  initialCapital: number;
  actualExpenses: number;
  budgetUtilization: number | null;
  overBudget: boolean;
  riskLevel: ProjectRiskLevel;
};

export type DashboardSummary = {
  totalProjects: number;
  totalContractValue: number;
  totalInitialCapital: number;
  totalActualExpenses: number;
  overBudgetCount: number;
  riskThresholdPercent: number;
  projectsAtRisk: ProjectAtRisk[];
};

export const getDashboardSummary = (signal?: AbortSignal) =>
  api<DashboardSummary>("/dashboard/summary", { signal });

export const getProjects = () => api<Project[]>("/projects");

export const getWorkers = () => api<Worker[]>("/workers");

export const getCashflow = (
  projectId: string,
  startDate: string,
  endDate: string,
) => {
  const params = new URLSearchParams({ startDate, endDate });

  return api<CashflowResponse>(
    `/cashflow/${projectId}?${params.toString()}`,
  );
};
