"use client";

import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import type { Project } from "@/features/projects/api";
import {
  createPayroll,
  type PayrollRecord,
} from "@/features/payroll/api";
import { formatShortDateId } from "@/lib/dates";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2.5 text-sm font-normal text-ink shadow-xs transition focus:border-g3 disabled:cursor-not-allowed disabled:bg-surface disabled:text-mute";

export function GeneratePayrollDialog({
  projects,
  defaultProjectId,
  onClose,
  onSuccess,
}: {
  projects: Project[];
  defaultProjectId?: string;
  onClose: () => void;
  onSuccess: (created: PayrollRecord) => void;
}) {
  const [projectId, setProjectId] = useState(
    defaultProjectId || projects[0]?.id || "",
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const selectedProject = projects.find((p) => p.id === projectId);
  const dateRangeInvalid =
    Boolean(startDate && endDate && startDate > endDate);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;

    if (!projectId) {
      setError("Proyek wajib dipilih.");
      return;
    }
    if (!startDate || !endDate) {
      setError("Tanggal mulai dan tanggal akhir wajib diisi.");
      return;
    }
    if (startDate > endDate) {
      setError("Tanggal mulai tidak boleh melebihi tanggal akhir.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const created = await createPayroll({
        projectId,
        startDate,
        endDate,
      });
      onSuccess(created);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Gagal membuat payroll. Periksa kembali data presensi.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      labelledBy="generate-payroll-title"
      closeOnEscape={!busy}
      onClose={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-[14px] border border-line bg-card p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="generate-payroll-title"
              className="font-display text-xl font-semibold text-ink"
            >
              Buat Rekap Penggajian
            </h2>
            <p className="mt-1 text-xs text-mute">
              Hitung rekapitulasi upah dan lembur pekerja berdasarkan presensi
              yang belum masuk payroll.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4">
          <label className="grid gap-1.5 text-sm font-semibold">
            Proyek
            <select
              className={field}
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              disabled={busy || projects.length === 0}
              required
            >
              {projects.length === 0 ? (
                <option value="">Belum ada proyek tersedia</option>
              ) : (
                projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))
              )}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-semibold">
              Tanggal Mulai
              <input
                type="date"
                className={field}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={busy}
                required
              />
            </label>

            <label className="grid gap-1.5 text-sm font-semibold">
              Tanggal Akhir
              <input
                type="date"
                className={field}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                disabled={busy}
                required
              />
            </label>
          </div>

          {dateRangeInvalid && (
            <p className="text-xs font-medium text-brand-dark dark:text-brand">
              Tanggal mulai tidak boleh melebihi tanggal akhir.
            </p>
          )}

          {/* Ringkasan informasi periode */}
          <div className="rounded-lg border border-line bg-surface p-3.5 text-xs">
            <p className="font-semibold text-g1">Ringkasan Periode</p>
            <div className="mt-1.5 grid gap-1 text-mute">
              <span>
                Proyek:{" "}
                <strong className="text-ink">
                  {selectedProject?.name ?? "-"}
                </strong>
              </span>
              <span>
                Periode:{" "}
                <strong className="text-ink">
                  {startDate && endDate
                    ? `${formatShortDateId(startDate)} sampai ${formatShortDateId(endDate)}`
                    : "Belum ditentukan"}
                </strong>
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border-l-4 border-brand bg-osoft p-3 text-xs text-ink"
          >
            {error}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-60"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={
              busy ||
              projects.length === 0 ||
              !projectId ||
              !startDate ||
              !endDate ||
              dateRangeInvalid
            }
            className="cursor-pointer rounded-[10px] bg-brand px-5 py-2 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Memproses..." : "Buat Rekap"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
