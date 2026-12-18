"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { showApiError } from "@/lib/api";
import {
  createProject,
  createSupervisor,
  getProject,
  getProjects,
  type CreateProjectInput,
  type CreateSupervisorInput,
} from "./api";

export const PROJECTS_QUERY_KEY = ["projects"] as const;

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

export function useCreateSupervisor() {
  return useMutation({
    mutationFn: (input: CreateSupervisorInput) => createSupervisor(input),
    onSuccess: (sup) => {
      toast.success(`Supervisor ${sup.name} berhasil dibuat`);
    },
    onError: (err) => showApiError(err, "Gagal membuat akun supervisor"),
  });
}
