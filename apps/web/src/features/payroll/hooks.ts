"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ATTENDANCE_QUERY_KEY } from "@/features/attendance/hooks";
import { CASHFLOW_QUERY_KEY } from "@/features/cashflow/hooks";
import { showApiError } from "@/lib/api";
import {
  createPayroll,
  getPayroll,
  getPayrolls,
  markPayrollDetailPaid,
  type CreatePayrollInput,
} from "./api";

export const PAYROLL_QUERY_KEY = ["payroll"] as const;

export function usePayrolls() {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEY,
    queryFn: getPayrolls,
  });
}

export function usePayroll(id?: string) {
  return useQuery({
    queryKey: [...PAYROLL_QUERY_KEY, "detail", id ?? ""],
    queryFn: () => getPayroll(id!),
    enabled: Boolean(id),
  });
}

export function useCreatePayroll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreatePayrollInput) => createPayroll(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: ATTENDANCE_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CASHFLOW_QUERY_KEY });
      toast.success("Payroll berhasil dibuat");
    },
    onError: (err) => showApiError(err, "Gagal membuat payroll"),
  });
}

export function useMarkPayrollDetailPaid() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payrollId,
      detailId,
    }: {
      payrollId: string;
      detailId: string;
    }) => markPayrollDetailPaid(payrollId, detailId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CASHFLOW_QUERY_KEY });
      toast.success("Pembayaran pekerja berhasil ditandai lunas");
    },
    onError: (err) =>
      showApiError(err, "Gagal memperbarui status pembayaran"),
  });
}
