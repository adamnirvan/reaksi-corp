import { api } from "@/lib/api";

export type ProjectStatus = "ACTIVE" | "RETENTION" | "COMPLETED";

export type ProjectSupervisor = {
  id: string;
  name: string;
  email: string;
};

export type Project = {
  id: string;
  name: string;
  description: string | null;
  startDate: string;
  endDate: string;
  contractValue: string;
  initialCapital: string;
  retentionRate: string;
  warrantyDuration: number;
  status: ProjectStatus;
  retentionStartedAt: string | null;
  retentionEndsAt: string | null;
  completedAt: string | null;
  supervisor: ProjectSupervisor;
};

export type CreateProjectPayload = {
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  contractValue: string;
  initialCapital: string;
  supervisorEmail: string;
};

export const getProjects = () => api<Project[]>("/projects");

export const getProject = (id: string) =>
  api<Project>(`/projects/${id}`);

export const createProject = (payload: CreateProjectPayload) =>
  api<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const deleteProject = (id: string) =>
  api<{ message: string; id: string }>(`/projects/${id}`, {
    method: "DELETE",
  });

export const startProjectRetention = (id: string) =>
  api<Project>(`/projects/${id}/start-retention`, {
    method: "PATCH",
  });

export const completeProject = (id: string) =>
  api<Project>(`/projects/${id}/complete`, {
    method: "PATCH",
  });

export type SupervisorOption = {
  id: string;
  name: string;
  email: string;
};

export const getSupervisors = () =>
  api<SupervisorOption[]>("/users/supervisors");
