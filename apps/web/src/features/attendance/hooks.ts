"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { showApiError } from "@/lib/api";
import {
  createDailyAttendance,
  getAttendance,
  updateAttendance,
  type CreateDailyAttendanceInput,
  type UpdateAttendanceInput,
} from "./api";

export const ATTENDANCE_QUERY_KEY = ["attendance"] as const;

export function useAttendance(params?: { projectId?: string; date?: string }) {
  return useQuery({
    queryKey: [...ATTENDANCE_QUERY_KEY, params?.projectId ?? "", params?.date ?? ""],
    queryFn: () => getAttendance(params),
  });
}

export function useCreateDailyAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateDailyAttendanceInput) =>
      createDailyAttendance(input),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ATTENDANCE_QUERY_KEY });
      toast.success(`Berhasil menyimpan ${created.length} catatan kehadiran`);
    },
    onError: (err) => showApiError(err, "Gagal menyimpan kehadiran"),
  });
}

export function useUpdateAttendance() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAttendanceInput }) =>
      updateAttendance(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ATTENDANCE_QUERY_KEY });
      toast.success("Catatan kehadiran berhasil diperbarui");
    },
    onError: (err) => showApiError(err, "Gagal memperbarui kehadiran"),
  });
}
