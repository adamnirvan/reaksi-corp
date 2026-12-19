"use client";

import { useCallback, useEffect, useState } from "react";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import { Dialog } from "@/components/Dialog";
import { useAuth } from "@/features/auth/user-context";
import {
  confirmDailyAttendance,
  getDailyReportCompleteness,
} from "@/features/daily-reports/api";
import {
  createDailyAttendance,
  getAttendances,
  getWorkers,
  type AttendanceRecordItem,
  type AttendanceStatus,
  type Worker,
} from "@/features/operations/api";
import { idr } from "@/lib/api";
import { formatDateId, todayIso } from "@/lib/dates";
import {
  ATTENDANCE_STATUS_CLASSES,
  ATTENDANCE_STATUS_LABEL,
} from "@/lib/labels";
import { IconCheck, IconPlus, IconTrash } from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2 text-sm font-normal text-ink shadow-xs transition focus:border-g3 disabled:cursor-not-allowed disabled:bg-surface disabled:text-mute";

interface AttendanceDraft {
  workerId: string;
  status: AttendanceStatus;
  jobTitle: string;
  dailyWage: string;
  overtimeHours: string;
  overtimeAmount: string;
}

export default function ProjectAttendancePage() {
  const project = useProjectWorkspace();
  const { user } = useAuth();
  const isSupervisor = user?.role === "SUPERVISOR";

  const [date, setDate] = useState<string>(todayIso());
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecordItem[]>([]);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [rows, setRows] = useState<AttendanceDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const fetchDayData = useCallback(async () => {
    const [list, completeness] = await Promise.all([
      getAttendances(project.id, date),
      getDailyReportCompleteness(project.id, date, date).catch(() => null),
    ]);
    setAttendances(list);
    setIsConfirmed(Boolean(completeness?.days[0]?.attendanceConfirmed));
  }, [project.id, date]);

  useEffect(() => {
    let active = true;
    getWorkers()
      .then((list) => {
        if (active) setWorkers(list.filter((w) => w.isActive));
      })
      .catch(() => {
        // Ditangani saat membuka form
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      getAttendances(project.id, date),
      getDailyReportCompleteness(project.id, date, date).catch(() => null),
    ])
      .then(([list, completeness]) => {
        if (!active) return;
        setAttendances(list);
        setIsConfirmed(Boolean(completeness?.days[0]?.attendanceConfirmed));
        setError("");
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat catatan kehadiran",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [project.id, date]);

  function openModal() {
    const first = workers[0];
    setModalError("");
    setRows([
      {
        workerId: first?.id ?? "",
        status: "PRESENT",
        jobTitle: first?.defaultJobTitle ?? "",
        dailyWage: first?.defaultDailyWage ?? "150000",
        overtimeHours: "0",
        overtimeAmount: "0",
      },
    ]);
    setShowModal(true);
  }

  function updateRow(index: number, patch: Partial<AttendanceDraft>) {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row;
        const next = { ...row, ...patch };
        if (patch.workerId) {
          const w = workers.find((item) => item.id === patch.workerId);
          if (w) {
            next.jobTitle = w.defaultJobTitle ?? next.jobTitle;
            if (next.status === "PRESENT") {
              next.dailyWage = w.defaultDailyWage ?? next.dailyWage;
            }
          }
        }
        if (patch.status && patch.status !== "PRESENT") {
          next.dailyWage = "0";
          next.overtimeHours = "0";
          next.overtimeAmount = "0";
        } else if (patch.status === "PRESENT" && row.status !== "PRESENT") {
          const w = workers.find((item) => item.id === next.workerId);
          next.dailyWage = w?.defaultDailyWage ?? "150000";
        }
        return next;
      }),
    );
  }

  function removeRow(index: number) {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (rows.some((r) => !r.workerId.trim())) {
      setModalError("Pilih pekerja untuk setiap baris presensi.");
      return;
    }
    setBusy(true);
    setModalError("");
    try {
      await createDailyAttendance({
        projectId: project.id,
        date,
        records: rows.map((r) => ({
          workerId: r.workerId,
          status: r.status,
          jobTitle: r.jobTitle.trim() || undefined,
          dailyWage: r.dailyWage.trim(),
          overtimeHours: r.overtimeHours.trim(),
          overtimeAmount: r.overtimeAmount.trim(),
        })),
      });
      setShowModal(false);
      setSuccessMsg(`Presensi tanggal ${formatDateId(date)} berhasil disimpan.`);
      await fetchDayData();
    } catch (err: unknown) {
      setModalError(
        err instanceof Error ? err.message : "Gagal menyimpan presensi",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmAttendance() {
    if (confirming) return;
    setConfirming(true);
    setConfirmError("");
    try {
      await confirmDailyAttendance(project.id, date);
      setIsConfirmed(true);
      setShowConfirmModal(false);
      setSuccessMsg(
        `Presensi ${formatDateId(date)} berhasil dikonfirmasi${attendances.length === 0 ? " sebagai nihil" : ""}.`,
      );
      await fetchDayData();
    } catch (err: unknown) {
      setConfirmError(
        err instanceof Error
          ? err.message
          : "Gagal mengonfirmasi presensi",
      );
    } finally {
      setConfirming(false);
    }
  }

  return (
    <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-semibold text-ink">
              Presensi Pekerja
            </h2>
            {!loading && (
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  isConfirmed
                    ? "border-g1/25 bg-gsoft text-g1"
                    : "border-brand/35 bg-osoft text-brand-dark dark:text-brand"
                }`}
              >
                {isConfirmed ? "Terkonfirmasi" : "Belum dikonfirmasi"}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-mute">
            Catatan kehadiran pekerja pada tanggal {formatDateId(date)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            aria-label="Tanggal Presensi"
            value={date}
            onChange={(e) => {
              setLoading(true);
              setError("");
              setSuccessMsg("");
              setIsConfirmed(false);
              setDate(e.target.value);
            }}
            className={field}
          />
          {project.status !== "COMPLETED" && (
            <button
              type="button"
              onClick={openModal}
              disabled={workers.length === 0}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gbtn px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-gbtn-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconPlus className="h-4 w-4" />
              <span>Catat Presensi</span>
            </button>
          )}
          {isSupervisor && project.status !== "COMPLETED" && (
            <button
              type="button"
              onClick={() => {
                setConfirmError("");
                setShowConfirmModal(true);
              }}
              disabled={loading || confirming || isConfirmed}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-4 py-2 text-sm font-semibold text-ink shadow-xs transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconCheck className="h-4 w-4" />
              <span>
                {isConfirmed
                  ? "Sudah Dikonfirmasi"
                  : confirming
                    ? "Mengonfirmasi..."
                    : "Konfirmasi Presensi"}
              </span>
            </button>
          )}
        </div>
      </div>

      {successMsg && (
        <div
          role="status"
          className="mb-4 rounded-lg border-l-4 border-g3 bg-gsoft p-3 text-sm text-g1"
        >
          {successMsg}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-lg border-l-4 border-brand bg-osoft p-3 text-sm text-ink"
        >
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-mute">
          Memuat data kehadiran...
        </p>
      ) : attendances.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm text-mute">
            Belum ada catatan presensi untuk tanggal {formatDateId(date)}.
          </p>
        </div>
      ) : (
        <div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                  <th className="border-b border-line px-3 py-2.5">Pekerja</th>
                  <th className="border-b border-line px-3 py-2.5">Status</th>
                  <th className="border-b border-line px-3 py-2.5">Jabatan</th>
                  <th className="border-b border-line px-3 py-2.5 text-right">
                    Upah Harian
                  </th>
                  <th className="border-b border-line px-3 py-2.5 text-right">
                    Lembur
                  </th>
                </tr>
              </thead>
              <tbody>
                {attendances.map((item) => (
                  <tr key={item.id} className="transition hover:bg-surface/70">
                    <td className="border-b border-line px-3 py-3 font-medium">
                      {item.worker?.name ?? item.workerId}
                    </td>
                    <td className="border-b border-line px-3 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[item.status]}`}
                      >
                        {ATTENDANCE_STATUS_LABEL[item.status]}
                      </span>
                    </td>
                    <td className="border-b border-line px-3 py-3">
                      {item.jobTitle ?? "-"}
                    </td>
                    <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                      {idr(Number(item.dailyWage))}
                    </td>
                    <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                      {item.overtimeHours} jam ({idr(Number(item.overtimeAmount))})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">
            {attendances.map((item) => (
              <article
                key={item.id}
                className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-ink">
                      {item.worker?.name ?? item.workerId}
                    </h3>
                    <p className="mt-0.5 text-xs text-mute">
                      {item.jobTitle ?? "Tanpa jabatan"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[item.status]}`}
                  >
                    {ATTENDANCE_STATUS_LABEL[item.status]}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                  <div>
                    <dt className="text-xs font-semibold text-mute">
                      Upah harian
                    </dt>
                    <dd className="mt-0.5 tabular-nums">{idr(Number(item.dailyWage))}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-mute">Lembur</dt>
                    <dd className="mt-0.5 tabular-nums">{item.overtimeHours} jam</dd>
                    <dd className="text-xs text-mute tabular-nums">
                      {idr(Number(item.overtimeAmount))}
                    </dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        </div>
      )}

      {showConfirmModal && (
        <Dialog
          labelledBy="confirm-attendance-title"
          closeOnEscape={!confirming}
          onClose={() => setShowConfirmModal(false)}
        >
          <div className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl">
            <h3
              id="confirm-attendance-title"
              className="font-display text-xl font-semibold text-ink"
            >
              Konfirmasi Presensi Harian?
            </h3>
            <p className="mt-2 text-sm text-mute">
              {attendances.length === 0
                ? `Belum ada pekerja tercatat pada ${formatDateId(date)}. Presensi akan dikonfirmasi sebagai nihil (0 pekerja).`
                : `Anda akan mengonfirmasi ${attendances.length} catatan presensi pekerja pada tanggal ${formatDateId(date)}.`}
            </p>
            <p className="mt-2 text-xs text-mute">
              Jika ada presensi baru yang ditambahkan setelah konfirmasi, status
              konfirmasi akan otomatis dibatalkan untuk ditinjau ulang.
            </p>

            {confirmError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border-l-4 border-brand bg-osoft p-2.5 text-xs text-ink"
              >
                {confirmError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={confirming}
                onClick={() => setShowConfirmModal(false)}
                className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={confirming}
                onClick={handleConfirmAttendance}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gbtn px-4 py-2 text-sm font-semibold text-white transition hover:bg-gbtn-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                <IconCheck className="h-4 w-4" />
                <span>{confirming ? "Mengonfirmasi..." : "Ya, Konfirmasi"}</span>
              </button>
            </div>
          </div>
        </Dialog>
      )}

      {showModal && (
        <Dialog
          labelledBy="attendance-dialog-title"
          closeOnEscape={!busy}
          onClose={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl rounded-[14px] border border-line bg-card p-6 shadow-xl"
          >
            <h3
              id="attendance-dialog-title"
              className="font-display text-xl font-semibold"
            >
              Catat Presensi ({formatDateId(date)})
            </h3>

            <div className="mt-4 grid max-h-[60vh] gap-4 overflow-y-auto pr-1">
              {rows.map((row, idx) => {
                const isPresent = row.status === "PRESENT";
                return (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-lg border border-line bg-surface p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-mute">
                        Baris {idx + 1}
                      </span>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeRow(idx)}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-red-700 hover:underline dark:text-red-300"
                        >
                          <IconTrash className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-semibold">
                        Pekerja
                        <select
                          className={field}
                          value={row.workerId}
                          onChange={(e) =>
                            updateRow(idx, { workerId: e.target.value })
                          }
                          required
                        >
                          {workers.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="grid gap-1 text-xs font-semibold">
                        Status
                        <select
                          className={field}
                          value={row.status}
                          onChange={(e) =>
                            updateRow(idx, {
                              status: e.target.value as AttendanceStatus,
                            })
                          }
                        >
                          <option value="PRESENT">Hadir</option>
                          <option value="ABSENT">Tidak hadir</option>
                          <option value="SICK">Sakit</option>
                          <option value="LEAVE">Izin</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <label className="grid gap-1 text-xs font-semibold">
                        Jabatan
                        <input
                          className={field}
                          value={row.jobTitle}
                          onChange={(e) =>
                            updateRow(idx, { jobTitle: e.target.value })
                          }
                          placeholder="Tukang taman"
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold">
                        Upah Harian
                        <input
                          className={field}
                          inputMode="numeric"
                          pattern="^\d+(\.\d{1,2})?$"
                          value={row.dailyWage}
                          disabled={!isPresent}
                          onChange={(e) =>
                            updateRow(idx, { dailyWage: e.target.value })
                          }
                          required
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold">
                        Jam Lembur
                        <input
                          className={field}
                          inputMode="numeric"
                          pattern="^\d+(\.\d{1,2})?$"
                          value={row.overtimeHours}
                          disabled={!isPresent}
                          onChange={(e) =>
                            updateRow(idx, { overtimeHours: e.target.value })
                          }
                          required
                        />
                      </label>

                      <label className="grid gap-1 text-xs font-semibold">
                        Upah Lembur
                        <input
                          className={field}
                          inputMode="numeric"
                          pattern="^\d+(\.\d{1,2})?$"
                          value={row.overtimeAmount}
                          disabled={!isPresent}
                          onChange={(e) =>
                            updateRow(idx, { overtimeAmount: e.target.value })
                          }
                          required
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {modalError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border-l-4 border-brand bg-osoft p-2.5 text-xs text-ink"
              >
                {modalError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  const w = workers[0];
                  setRows((prev) => [
                    ...prev,
                    {
                      workerId: w?.id ?? "",
                      status: "PRESENT",
                      jobTitle: w?.defaultJobTitle ?? "",
                      dailyWage: w?.defaultDailyWage ?? "150000",
                      overtimeHours: "0",
                      overtimeAmount: "0",
                    },
                  ]);
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-g1 shadow-xs transition hover:bg-gsoft"
              >
                <IconPlus className="h-3.5 w-3.5" />
                <span>Baris Pekerja</span>
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowModal(false)}
                  className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-lg bg-gbtn px-5 py-2 text-sm font-semibold text-white transition hover:bg-gbtn-hover disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? "Menyimpan..." : "Simpan Presensi"}
                </button>
              </div>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
