"use client";

import { useQuery } from "@tanstack/react-query";
import { getExpenses } from "./api";

export const EXPENSES_QUERY_KEY = ["expenses"] as const;

export function useExpenses(params?: { projectId?: string; date?: string }) {
  return useQuery({
    queryKey: [...EXPENSES_QUERY_KEY, params?.projectId ?? "", params?.date ?? ""],
    queryFn: () => getExpenses(params),
  });
}
