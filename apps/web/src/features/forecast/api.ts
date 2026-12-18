import { api } from "@/lib/api";

export type ForecastResponse = {
  status: "available" | "unavailable";
  projectId: string;
  code?:
    | "PROJECT_NOT_ACTIVE"
    | "NO_ELIGIBLE_CUTOFF"
    | "DATA_COMPLETENESS_UNVERIFIABLE";
  reason?: string;
  forecast?: number;
  limit?: number;
  difference?: number;
  alert?: boolean;
  cutoff?: string;
  version?: string;
};

export const getProjectForecast = (projectId: string) =>
  api<ForecastResponse>(`/forecast/${projectId}`);
