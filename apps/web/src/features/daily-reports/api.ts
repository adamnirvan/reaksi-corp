import { api } from "@/lib/api";
import type { components } from "@/types/api";

export type CreateDailyReportInput = components["schemas"]["CreateDailyReportDto"];

export type CreateDailyReportResponse = {
  message: string;
  projectId: string;
  date: string;
  summary: {
    totalWorkers: number;
    totalExpenses: number;
    totalWages: number;
    totalOvertime: number;
    totalExpenseAmount: number;
  };
};

export function createDailyReport(input: CreateDailyReportInput) {
  return api<CreateDailyReportResponse>("/daily-reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
