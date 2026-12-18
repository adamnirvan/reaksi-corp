import { api } from "@/lib/api";
import type { components } from "@/types/api";

export type Worker = Omit<
  components["schemas"]["WorkerResponseDto"],
  "phone" | "defaultJobTitle"
> & {
  phone?: string | null;
  defaultJobTitle?: string | null;
};

export type CreateWorkerInput = components["schemas"]["CreateWorkerDto"];

export type UpdateWorkerInput = Omit<
  components["schemas"]["UpdateWorkerDto"],
  "phone" | "defaultJobTitle"
> & {
  phone?: string | null;
  defaultJobTitle?: string | null;
};

export function getWorkers() {
  return api<Worker[]>("/workers");
}

export function createWorker(input: CreateWorkerInput) {
  return api<Worker>("/workers", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateWorker(id: string, input: UpdateWorkerInput) {
  return api<Worker>(`/workers/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}
