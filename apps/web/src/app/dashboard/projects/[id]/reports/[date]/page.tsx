"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import {
  getDailyReportDetail,
  type DailyReportDetailResponse,
} from "@/features/daily-reports/api";
import { idr } from "@/lib/api";
import { formatDateId } from "@/lib/dates";
import {
  ATTENDANCE_STATUS_CLASSES,
  ATTENDANCE_STATUS_LABEL,
  EXPENSE_CATEGORY_LABEL,
} from "@/lib/labels";
import { IconArrowLeft } from "@/components/Icons";

export default function ProjectDailyReportDetailPage() {
  const project = useProjectWorkspace();
  const { date } = useParams<{ date: string }>();

  const [detail, setDetail] = useState<DailyReportDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDailyReportDetail(project.id, date)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat detail laporan harian",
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

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">
            Laporan Harian {formatDateId(date)}
          </h2>
          <p className="text-xs text-mute">Tanggal: {date}</p>
        </div>
        <Link
          href={`/dashboard/projects/${project.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-4 py-2 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface print:hidden"
        >
          <IconArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali</span>
        </Link>
      </div>

      {loading && (
        <div className="rounded-[14px] border border-line bg-card p-10 text-center text-sm text-mute shadow-xs">
          Memuat detail laporan harian...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border-l-4 border-brand bg-osoft p-4 text-sm text-ink"
        >
          {error}
        </div>
      )}

      {!loading && detail && (
        <>
          <section className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-[14px] border border-line border-t-2 border-t-g1 bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Pekerja Hadir
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {detail.summary.presentCount} / {detail.summary.totalWorkers}
              </p>
            </div>
            <div className="rounded-[14px] border border-line border-t-2 border-t-g3 bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Upah & Lembur
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {idr(detail.summary.totalWages + detail.summary.totalOvertime)}
              </p>
            </div>
            <div className="rounded-[14px] border border-line border-t-2 border-t-brand bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Pengeluaran
              </p>
              <p className="mt-1 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {idr(detail.summary.totalExpenseAmount)}
              </p>
            </div>
          </section>

          <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs print:bg-white print:text-black">
            <h3 className="mb-4 font-display text-lg font-semibold">
              Presensi Pekerja ({detail.attendances.length})
            </h3>
            {detail.attendances.length === 0 ? (
              <p className="py-6 text-center text-sm text-mute">
                Belum ada catatan kehadiran pada tanggal ini.
              </p>
            ) : (
              <div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                      <th className="border-b border-line px-3 py-2.5">
                        Pekerja
                      </th>
                      <th className="border-b border-line px-3 py-2.5">
                        Status
                      </th>
                      <th className="border-b border-line px-3 py-2.5">
                        Jabatan
                      </th>
                      <th className="border-b border-line px-3 py-2.5 text-right">
                        Upah Harian
                      </th>
                      <th className="border-b border-line px-3 py-2.5 text-right">
                        Lembur
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.attendances.map((att) => (
                      <tr key={att.id} className="transition hover:bg-surface/70">
                        <td className="border-b border-line px-3 py-3 font-medium">
                          {att.workerName}
                        </td>
                        <td className="border-b border-line px-3 py-3">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[att.status]}`}>
                            {ATTENDANCE_STATUS_LABEL[att.status]}
                          </span>
                        </td>
                        <td className="border-b border-line px-3 py-3">
                          {att.jobTitle ?? "-"}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                          {idr(Number(att.dailyWage))}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                          {att.overtimeHours} jam ({idr(Number(att.overtimeAmount))})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="grid gap-3 md:hidden">
                {detail.attendances.map((att) => (
                  <li key={att.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div><h4 className="font-semibold text-ink">{att.workerName}</h4><p className="mt-0.5 text-xs text-mute">{att.jobTitle ?? "Tanpa jabatan"}</p></div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[att.status]}`}>{ATTENDANCE_STATUS_LABEL[att.status]}</span>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                      <div><dt className="text-xs font-semibold text-mute">Upah harian</dt><dd className="mt-0.5 tabular-nums">{idr(Number(att.dailyWage))}</dd></div>
                      <div><dt className="text-xs font-semibold text-mute">Lembur</dt><dd className="mt-0.5 tabular-nums">{att.overtimeHours} jam</dd><dd className="text-xs text-mute tabular-nums">{idr(Number(att.overtimeAmount))}</dd></div>
                    </dl>
                  </li>
                ))}
              </ul>
              </div>
            )}
          </section>

          <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs print:bg-white print:text-black">
            <h3 className="mb-4 font-display text-lg font-semibold">
              Pengeluaran Proyek ({detail.expenses.length})
            </h3>
            {detail.expenses.length === 0 ? (
              <p className="py-6 text-center text-sm text-mute">
                Belum ada catatan pengeluaran pada tanggal ini.
              </p>
            ) : (
              <div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                      <th className="border-b border-line px-3 py-2.5">
                        Kategori
                      </th>
                      <th className="border-b border-line px-3 py-2.5">
                        Deskripsi
                      </th>
                      <th className="border-b border-line px-3 py-2.5 text-right">
                        Nominal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.expenses.map((exp) => (
                      <tr key={exp.id} className="transition hover:bg-surface/70">
                        <td className="border-b border-line px-3 py-3">
                          <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold">
                            {EXPENSE_CATEGORY_LABEL[exp.category]}
                          </span>
                        </td>
                        <td className="border-b border-line px-3 py-3">
                          {exp.description}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                          {idr(Number(exp.amount))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="grid gap-3 md:hidden">
                {detail.expenses.map((exp) => (
                  <li key={exp.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-semibold text-ink">{EXPENSE_CATEGORY_LABEL[exp.category]}</span>
                      <strong className="shrink-0 text-right text-sm text-ink tabular-nums">{idr(Number(exp.amount))}</strong>
                    </div>
                    <p className="border-t border-line pt-3 text-sm text-ink">{exp.description}</p>
                  </li>
                ))}
              </ul>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
