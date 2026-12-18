"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { showApiError } from "@/lib/api";
import {
  createWorker,
  getWorkers,
  updateWorker,
  type CreateWorkerInput,
  type UpdateWorkerInput,
} from "./api";

export const WORKERS_QUERY_KEY = ["workers"] as const;

export function useWorkers() {
  return useQuery({
    queryKey: WORKERS_QUERY_KEY,
    queryFn: getWorkers,
  });
}

export function useCreateWorker() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: CreateWorkerInput & { defaultDailyWage?: string },
    ) => {
      const { defaultDailyWage, ...createPayload } = payload;
      const created = await createWorker(createPayload);
      if (defaultDailyWage && Number(defaultDailyWage) > 0) {
        return updateWorker(created.id, { defaultDailyWage });
      }
      return created;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: WORKERS_QUERY_KEY });
      toast.success("Pekerja berhasil ditambahkan");
    },
    onError: (err) => {
      queryClient.invalidateQueries({ queryKey: WORKERS_QUERY_KEY });
      showApiError(err, "Gagal menambahkan pekerja");
    },
  });
}

export function useUpdateWorker() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateWorkerInput }) =>
      updateWorker(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: WORKERS_QUERY_KEY });
      toast.success("Data pekerja berhasil diperbarui");
    },
    onError: (err) => showApiError(err, "Gagal memperbarui data pekerja"),
  });
}
