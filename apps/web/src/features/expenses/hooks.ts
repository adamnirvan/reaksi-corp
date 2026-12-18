"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CASHFLOW_QUERY_KEY } from "@/features/cashflow/hooks";
import { showApiError } from "@/lib/api";
import {
  createDailyExpenses,
  getExpense,
  getExpenses,
  updateExpense,
  type CreateDailyExpenseInput,
  type UpdateExpenseInput,
} from "./api";

export const EXPENSES_QUERY_KEY = ["expenses"] as const;

export function useExpenses(params?: { projectId?: string; date?: string }) {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, params?.projectId ?? "", params?.date ?? ""],
    queryFn: () => getExpenses(params),
  });
}

export function useExpense(id?: string) {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, "detail", id ?? ""],
    queryFn: () => getExpense(id!),
    enabled: Boolean(id),
  });
}

export function useCreateDailyExpenses() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDailyExpenseInput) => createDailyExpenses(input),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CASHFLOW_QUERY_KEY });
      toast.success(`Berhasil menyimpan ${created.length} catatan pengeluaran`);
    },
    onError: (err) => showApiError(err, "Gagal menyimpan pengeluaran"),
  });
}

export function useUpdateExpense() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateExpenseInput }) =>
      updateExpense(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CASHFLOW_QUERY_KEY });
      toast.success("Pengeluaran berhasil diperbarui");
    },
    onError: (err) => showApiError(err, "Gagal memperbarui pengeluaran"),
  });
}
