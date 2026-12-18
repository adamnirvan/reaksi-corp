import { api } from "@/lib/api";
import type { components } from "@/types/api";

export type Project = Omit<
  components["schemas"]["ProjectResponseDto"],
  "description"
> & {
  description?: string | null;
};

export type CreateProjectInput = components["schemas"]["CreateProjectDto"];
export type UpdateProjectInput = Omit<
  components["schemas"]["UpdateProjectDto"],
  "description"
> & {
  description?: string | null;
};
export type CreateSupervisorInput = components["schemas"]["CreateSupervisorDto"];
export type SupervisorResponse = components["schemas"]["SupervisorResponseDto"];

export function getProjects() {
  return api<Project[]>("/projects");
}

export function getProject(id: string) {
  return api<Project>(`/projects/${id}`);
}

export function createProject(input: CreateProjectInput) {
  return api<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateProject(id: string, input: UpdateProjectInput) {
  return api<Project>(`/projects/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function getSupervisors() {
  return api<SupervisorResponse[]>("/users/supervisors");
}

export function createSupervisor(input: CreateSupervisorInput) {
  return api<SupervisorResponse>("/users/supervisors", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
