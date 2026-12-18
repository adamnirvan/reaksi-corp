import { api } from "@/lib/api";

export type CashflowTransaction = {
  id: string;
  date: string;
  type: string;
  direction: "IN" | "OUT";
  description: string;
  amount: string;
};

export type ProjectCashflow = {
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
    totalPayrollPaid: string;
    closingBalance: string;
    unpaidPayroll: string;
    unpaidPayrollCount: number;
  };
  transactions: CashflowTransaction[];
};

export function getProjectCashflow(
  projectId: string,
  params: { startDate: string; endDate: string },
) {
  const qs = new URLSearchParams({
    startDate: params.startDate,
    endDate: params.endDate,
  }).toString();
  return api<ProjectCashflow>(`/cashflow/${projectId}?${qs}`);
}
