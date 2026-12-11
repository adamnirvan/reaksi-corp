import { api } from "@/lib/api";
export const getProjects = () => api<any[]>("/projects");
export const getWorkers = () => api<any[]>("/workers");
export const getCashflow = (projectId: string) => api<Record<string, any>>(`/cashflow/${projectId}`);
