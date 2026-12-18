"use client";

import { useQuery } from "@tanstack/react-query";
import { getProjectCashflow } from "./api";

export const CASHFLOW_QUERY_KEY = ["cashflow"] as const;

export function useProjectCashflow(
  projectId: string | undefined,
  params: { startDate: string; endDate: string },
) {
  return useQuery({
    queryKey: [
      ...CASHFLOW_QUERY_KEY,
      projectId ?? "",
      params.startDate,
      params.endDate,
    ],
    queryFn: () => getProjectCashflow(projectId!, params),
    enabled: Boolean(projectId && params.startDate && params.endDate),
  });
}
