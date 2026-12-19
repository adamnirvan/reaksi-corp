"use client";

import { useCallback, useEffect, useState } from "react";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import { Dialog } from "@/components/Dialog";
import { confirmDailyAttendance } from "@/features/daily-reports/api";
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

const field =
  "rounded-[10px] border border-line bg-white px-3 py-2 text-sm font-normal focus:border-g3";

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

  const [date, setDate] = useState<string>(todayIso());
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [confirming, setConfirming] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [rows, setRows] = useState<AttendanceDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const fetchAttendances = useCallback(async () => {
    const list = await getAttendances(project.id, date);
    setAttendances(list);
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
    getAttendances(project.id, date)
      .then((list) => {
        if (!active) return;
        setAttendances(list);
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
            next.dailyWage = w.defaultDailyWage ?? next.dailyWage;
          }
        }
        if (patch.status && patch.status !== "PRESENT") {
          next.dailyWage = "0";
          next.overtimeHours = "0";
          next.overtimeAmount = "0";
        }
        return next;
      }),
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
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
      await fetchAttendances();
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
    setError("");
    try {
      await confirmDailyAttendance(project.id, date);
      setSuccessMsg(`Presensi ${formatDateId(date)} berhasil dikonfirmasi${attendances.length === 0 ? " sebagai nihil" : ""}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengonfirmasi presensi");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <section className="rounded-[14px] border border-line bg-white p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">
            Presensi Pekerja
          </h2>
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
              setDate(e.target.value);
            }}
            className={field}
          />
          <button
            type="button"
            onClick={openModal}
            disabled={workers.length === 0 || project.status === "COMPLETED"}
            hidden={project.status === "COMPLETED"}
            className="cursor-pointer rounded-lg bg-g2 px-4 py-2 text-sm font-semibold text-white hover:bg-g1 disabled:opacity-50"
          >
            Catat Presensi
          </button>
          {project.status !== "COMPLETED" && (
            <button
              type="button"
              onClick={handleConfirmAttendance}
              disabled={loading || confirming}
              className="cursor-pointer rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              {confirming ? "Mengonfirmasi..." : "Konfirmasi Presensi"}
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
              <tr className="text-left text-mute">
                <th className="border-b border-line px-3 py-2.5">Pekerja</th>
                <th className="border-b border-line px-3 py-2.5">Status</th>
                <th className="border-b border-line px-3 py-2.5">Jabatan</th>
                <th className="border-b border-line px-3 py-2.5">
                  Upah Harian
                </th>
                <th className="border-b border-line px-3 py-2.5">Lembur</th>
              </tr>
            </thead>
            <tbody>
              {attendances.map((item) => (
                <tr key={item.id} className="hover:bg-gsoft/40">
                  <td className="border-b border-line px-3 py-3 font-medium">
                    {item.worker?.name ?? item.workerId}
                  </td>
                  <td className="border-b border-line px-3 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[item.status]}`}>
                      {ATTENDANCE_STATUS_LABEL[item.status]}
                    </span>
                  </td>
                  <td className="border-b border-line px-3 py-3">
                    {item.jobTitle ?? "-"}
                  </td>
                  <td className="border-b border-line px-3 py-3">
                    {idr(Number(item.dailyWage))}
                  </td>
                  <td className="border-b border-line px-3 py-3">
                    {item.overtimeHours} jam ({idr(Number(item.overtimeAmount))})
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 md:hidden">
          {attendances.map((item) => (
            <article key={item.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-ink">{item.worker?.name ?? item.workerId}</h3>
                  <p className="mt-0.5 text-xs text-mute">{item.jobTitle ?? "Tanpa jabatan"}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[item.status]}`}>
                  {ATTENDANCE_STATUS_LABEL[item.status]}
                </span>
              </div>
              <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                <div><dt className="text-xs font-semibold text-mute">Upah harian</dt><dd className="mt-0.5">{idr(Number(item.dailyWage))}</dd></div>
                <div><dt className="text-xs font-semibold text-mute">Lembur</dt><dd className="mt-0.5">{item.overtimeHours} jam</dd><dd className="text-xs text-mute">{idr(Number(item.overtimeAmount))}</dd></div>
              </dl>
            </article>
          ))}
        </div>
        </div>
      )}

      {showModal && (
        <Dialog
          labelledBy="attendance-dialog-title"
          closeOnEscape={!busy}
          onClose={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl rounded-[14px] border border-line bg-white p-6 shadow-xl"
          >
            <h3 id="attendance-dialog-title" className="font-display text-xl font-semibold">
              Catat Presensi ({formatDateId(date)})
            </h3>

            <div className="mt-4 grid max-h-[60vh] gap-4 overflow-y-auto pr-1">
              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid gap-3 rounded-lg border border-line bg-surface p-4"
                >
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
                        onChange={(e) =>
                          updateRow(idx, { overtimeAmount: e.target.value })
                        }
                        required
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {modalError && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-osoft p-2.5 text-xs text-ink"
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
                className="cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-semibold text-g1 hover:bg-gsoft"
              >
                + Baris Pekerja
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowModal(false)}
                  className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:bg-surface"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-lg bg-g2 px-5 py-2 text-sm font-semibold text-white hover:bg-g1 disabled:opacity-60"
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
