import { api } from "@/lib/api";

export type DailyTrendDay = {
  date: string;
  presentCount: number;
  totalWorkers: number;
  totalWages: number;
  totalExpenses: number;
  totalSpending: number;
  expenseCount: number;
  hasReport: boolean;
};

export type DailyReportTrendResponse = {
  projectId: string;
  projectName: string;
  period: {
    startDate: string;
    endDate: string;
  };
  capital: {
    initialCapital: number;
    totalIncomeAllTime: number;
    totalWagesAllTime: number;
    totalExpensesAllTime: number;
    totalSpentAllTime: number;
    remainingCapital: number;
  };
  days: DailyTrendDay[];
};

export type DailyReportDetailResponse = {
  projectId: string;
  projectName: string;
  date: string;
  attendances: Array<{
    id: string;
    workerId: string;
    workerName: string;
    status: "PRESENT" | "ABSENT" | "SICK" | "LEAVE";
    jobTitle: string | null;
    dailyWage: string;
    overtimeHours: string;
    overtimeAmount: string;
  }>;
  expenses: Array<{
    id: string;
    category:
      | "MATERIAL"
      | "OPERATIONAL"
      | "TRANSPORTATION"
      | "CONSUMPTION"
      | "MAINTENANCE"
      | "OTHER";
    description: string;
    amount: string;
    referenceNumber: string | null;
  }>;
  summary: {
    totalWorkers: number;
    presentCount: number;
    totalWages: number;
    totalOvertime: number;
    totalExpenseAmount: number;
    totalSpending: number;
  };
};

export type SevenDayInsightResponse = {
  source: "LLM" | "FALLBACK";
  sections: {
    periodSummary: string;
    currentCondition: string;
    safeLimit: string;
    recommendations: string[];
  };
  text: string;
  model: string | null;
};

export const getDailyReportTrend = (
  projectId: string,
  startDate?: string,
  endDate?: string,
) => {
  const params = new URLSearchParams({ projectId });
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  return api<DailyReportTrendResponse>(
    `/daily-reports/trend?${params.toString()}`,
  );
};

export const getDailyReportDetail = (projectId: string, date: string) => {
  const params = new URLSearchParams({ projectId, date });
  return api<DailyReportDetailResponse>(
    `/daily-reports/detail?${params.toString()}`,
  );
};

export type DailyReportCompletenessDay = {
  date: string;
  attendanceConfirmed: boolean;
  expensesConfirmed: boolean;
  complete: boolean;
  missingSections: Array<"attendance" | "expenses">;
};

export type DailyReportCompletenessResponse = {
  projectId: string;
  days: DailyReportCompletenessDay[];
};

export type DailyReportConfirmResponse = {
  id: string;
  projectId: string;
  date: string;
  attendanceConfirmedAt: string | null;
  attendanceConfirmedById: string | null;
  expensesConfirmedAt: string | null;
  expensesConfirmedById: string | null;
};

export const getDailyReportCompleteness = (
  projectId: string,
  from: string,
  to: string,
) => {
  const params = new URLSearchParams({ projectId, from, to });
  return api<DailyReportCompletenessResponse>(
    `/daily-reports/completeness?${params.toString()}`,
  );
};

export const confirmDailyAttendance = (projectId: string, date: string) =>
  api<DailyReportConfirmResponse>(
    `/daily-reports/${projectId}/${date}/attendance/confirm`,
    {
      method: "PATCH",
    },
  );

export const confirmDailyExpenses = (projectId: string, date: string) =>
  api<DailyReportConfirmResponse>(
    `/daily-reports/${projectId}/${date}/expenses/confirm`,
    {
      method: "PATCH",
    },
  );

export const generateSevenDayInsight = (
  projectId: string,
  startDate: string,
  endDate: string,
) =>
  api<SevenDayInsightResponse>("/daily-reports/insights", {
    method: "POST",
    body: JSON.stringify({ projectId, startDate, endDate }),
  });
