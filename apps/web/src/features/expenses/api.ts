import { api } from "@/lib/api";
import type { ExpenseCategory } from "@/lib/format";
import type { components } from "@/types/api";

export type ExpenseRecordInput = components["schemas"]["ExpenseRecordDto"];
export type CreateDailyExpenseInput =
  components["schemas"]["CreateDailyExpenseDto"];
export type UpdateExpenseInput = components["schemas"]["UpdateExpenseDto"];

export type ExpenseItem = {
  id: string;
  date: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
  referenceNumber?: string | null;
  projectId: string;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  project?: {
    id: string;
    name: string;
  };
};

export function getExpenses(params?: { projectId?: string; date?: string }) {
  const search = new URLSearchParams();
  if (params?.projectId) search.set("projectId", params.projectId);
  if (params?.date) search.set("date", params.date);
  const qs = search.toString();
  return api<ExpenseItem[]>(`/expenses${qs ? `?${qs}` : ""}`);
}

export function getExpense(id: string) {
  return api<ExpenseItem>(`/expenses/${id}`);
}

export function createDailyExpenses(input: CreateDailyExpenseInput) {
  return api<ExpenseItem[]>("/expenses", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateExpense(id: string, input: UpdateExpenseInput) {
  return api<ExpenseItem>(`/expenses/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
