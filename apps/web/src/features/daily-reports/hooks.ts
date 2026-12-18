"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ATTENDANCE_QUERY_KEY } from "@/features/attendance/hooks";
import { CASHFLOW_QUERY_KEY } from "@/features/cashflow/hooks";
import { EXPENSES_QUERY_KEY } from "@/features/expenses/hooks";
import { showApiError } from "@/lib/api";
import { createDailyReport, type CreateDailyReportInput } from "./api";

export function useCreateDailyReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDailyReportInput) => createDailyReport(input),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ATTENDANCE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: EXPENSES_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CASHFLOW_QUERY_KEY });
      toast.success(res.message || "Laporan harian berhasil disimpan");
    },
    onError: (err) => showApiError(err, "Gagal menyimpan laporan harian"),
  });
}
