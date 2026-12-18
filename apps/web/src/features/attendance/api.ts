import { api } from "@/lib/api";
import type { AttendanceStatus } from "@/lib/format";
import type { components } from "@/types/api";

export type AttendanceRecordInput = components["schemas"]["AttendanceRecordDto"];
export type CreateDailyAttendanceInput =
  components["schemas"]["CreateDailyAttendanceDto"];
export type UpdateAttendanceInput = components["schemas"]["UpdateAttendanceDto"];

export type AttendanceItem = {
  id: string;
  date: string;
  status: AttendanceStatus;
  jobTitle?: string | null;
  dailyWage: string;
  overtimeHours: string;
  overtimeAmount: string;
  workerId: string;
  projectId: string;
  payrollDetailId?: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  worker?: {
    id: string;
    name: string;
    phone?: string | null;
  };
  project?: {
    id: string;
    name: string;
  };
};

export function getAttendance(params?: { projectId?: string; date?: string }) {
  const search = new URLSearchParams();
  if (params?.projectId) search.set("projectId", params.projectId);
  if (params?.date) search.set("date", params.date);
  const qs = search.toString();
  return api<AttendanceItem[]>(`/attendance${qs ? `?${qs}` : ""}`);
}

export function createDailyAttendance(input: CreateDailyAttendanceInput) {
  return api<AttendanceItem[]>("/attendance", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAttendance(id: string, input: UpdateAttendanceInput) {
  return api<AttendanceItem>(`/attendance/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
