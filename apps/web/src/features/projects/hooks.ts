"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CASHFLOW_QUERY_KEY } from "@/features/cashflow/hooks";
import { showApiError } from "@/lib/api";
import {
  createProject,
  createSupervisor,
  getProject,
  getProjects,
  getSupervisors,
  updateProject,
  type CreateProjectInput,
  type CreateSupervisorInput,
  type UpdateProjectInput,
} from "./api";

export const PROJECTS_QUERY_KEY = ["projects"] as const;
export const SUPERVISORS_QUERY_KEY = ["supervisors"] as const;

export function useProjects() {
  return useQuery({
    queryKey: PROJECTS_QUERY_KEY,
    queryFn: getProjects,
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: [...PROJECTS_QUERY_KEY, id],
    queryFn: () => getProject(id),
    enabled: Boolean(id),
  });
}

export function useSupervisors(enabled = true) {
  return useQuery({
    queryKey: SUPERVISORS_QUERY_KEY,
    queryFn: getSupervisors,
    enabled,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) => createProject(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
      toast.success("Proyek berhasil dibuat");
    },
    onError: (err) => showApiError(err, "Gagal membuat proyek"),
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProjectInput }) =>
      updateProject(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: CASHFLOW_QUERY_KEY });
      toast.success("Data proyek berhasil diperbarui");
    },
    onError: (err) => showApiError(err, "Gagal memperbarui proyek"),
  });
}

export function useCreateSupervisor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateSupervisorInput) => createSupervisor(input),
    onSuccess: (sup) => {
      queryClient.invalidateQueries({ queryKey: SUPERVISORS_QUERY_KEY });
      toast.success(`Supervisor ${sup.name} berhasil dibuat`);
    },
    onError: (err) => showApiError(err, "Gagal membuat akun supervisor"),
  });
}
