"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DirectorGuard } from "@/components/RoleShell";
import { getProjects, type Project } from "@/features/projects/api";
import {
  getPayrolls,
  getPayrollSummary,
  type PayrollRecord,
  type PayrollSummary,
} from "@/features/payroll/api";
import { GeneratePayrollDialog } from "@/components/GeneratePayrollDialog";
import { idr } from "@/lib/api";
import { formatDateId } from "@/lib/dates";
import {
  IconCalendar,
  IconPlus,
  IconRotateCcw,
  IconTrendingUp,
  IconUsers,
  IconWallet,
} from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2 text-sm font-normal text-ink shadow-xs transition focus:border-g3";

function getPayrollRowTotal(payroll: PayrollRecord): number {
  if (payroll.summary) return payroll.summary.totalAmount;
  let total = 0;
  for (const d of payroll.details) {
    total += Number(d.totalAmount);
  }
  return total;
}

function PayrollManagementContent() {
  const router = useRouter();

  const [projects, setProjects] = useState<Project[]>([]);
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [summary, setSummary] = useState<PayrollSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);

  const [filterProjectId, setFilterProjectId] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const filterDateError =
    filterStartDate && filterEndDate && filterStartDate > filterEndDate
      ? "Tanggal mulai filter tidak boleh melebihi tanggal akhir."
      : "";

  useEffect(() => {
    let active = true;
    getProjects()
      .then((list) => {
        if (active) setProjects(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (filterDateError) return;

    const controller = new AbortController();
    const filters = {
      projectId: filterProjectId || undefined,
      startDate: filterStartDate || undefined,
      endDate: filterEndDate || undefined,
    };

    Promise.all([
      getPayrolls(filters, controller.signal),
      getPayrollSummary(filters, controller.signal),
    ])
      .then(([payrollList, summaryData]) => {
        if (controller.signal.aborted) return;
        setError("");
        setPayrolls(payrollList);
        setSummary(summaryData);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setPayrolls([]);
        setSummary(null);
        setError(
          err instanceof Error ? err.message : "Gagal memuat data payroll",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [
    filterProjectId,
    filterStartDate,
    filterEndDate,
    filterDateError,
    refreshTick,
  ]);

  function handleGenerated(created: PayrollRecord) {
    setDialogOpen(false);
    setSuccessMsg(
      `Payroll untuk proyek ${created.project.name} berhasil dibuat.`,
    );
    setRefreshTick((t) => t + 1);
    if (created.id) {
      router.push(`/dashboard/payroll/${created.id}`);
    }
  }

  return (
    <div className="mx-auto grid max-w-[1150px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Manajemen Penggajian
          </h1>
          <p className="mt-1 text-sm text-mute">
            Kelola dan pantau rekapitulasi penggajian pekerja berdasarkan proyek
            dan periode.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDialogOpen(true)}
          disabled={loading}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
        >
          <IconPlus className="h-4 w-4" />
          <span>Buat Rekap Penggajian</span>
        </button>
      </header>

      {successMsg && (
        <div
          role="status"
          className="rounded-lg border-l-4 border-g3 bg-gsoft p-3.5 text-sm text-g1"
        >
          {successMsg}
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

      <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
        <div className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="grid gap-1.5 text-xs font-semibold text-mute">
            Proyek
            <select
              className={field}
              value={filterProjectId}
              onChange={(e) => {
                setLoading(true);
                setFilterProjectId(e.target.value);
              }}
            >
              <option value="">Semua Proyek</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-mute">
            Tanggal Mulai Periode
            <input
              type="date"
              className={field}
              value={filterStartDate}
              onChange={(e) => {
                setLoading(true);
                setFilterStartDate(e.target.value);
              }}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-semibold text-mute">
            Tanggal Akhir Periode
            <input
              type="date"
              className={field}
              value={filterEndDate}
              onChange={(e) => {
                setLoading(true);
                setFilterEndDate(e.target.value);
              }}
            />
          </label>

          <div className="flex justify-start lg:justify-end">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setFilterProjectId("");
                setFilterStartDate("");
                setFilterEndDate("");
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink shadow-xs transition hover:bg-gsoft"
            >
              <IconRotateCcw className="h-3.5 w-3.5" />
              <span>Reset Filter</span>
            </button>
          </div>
        </div>

        {filterDateError && (
          <p className="mt-3 text-xs font-medium text-brand-dark dark:text-brand">
            {filterDateError}
          </p>
        )}
      </section>

      {loading ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-[14px] border border-line bg-card p-5 shadow-xs"
            />
          ))}
        </section>
      ) : (
        !error &&
        !filterDateError &&
        summary && (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[14px] border border-line border-t-2 border-t-g1 bg-card p-5 shadow-xs transition hover:border-g1/40">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                  Total Payroll
                </p>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gsoft text-g1">
                  <IconWallet className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-g1">
                {idr(summary.totalPayroll)}
              </p>
            </div>
            <div className="rounded-[14px] border border-line border-t-2 border-t-g3 bg-card p-5 shadow-xs transition hover:border-g1/40">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                  Jumlah Pekerja
                </p>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gsoft text-g1">
                  <IconUsers className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {summary.workerCount}
              </p>
            </div>
            <div className="rounded-[14px] border border-line border-t-2 border-t-brand bg-card p-5 shadow-xs transition hover:border-brand/40">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                  Total Hari Kerja
                </p>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-osoft text-brand-dark dark:text-brand">
                  <IconCalendar className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {summary.totalWorkDays} hari
              </p>
            </div>
            <div className="rounded-[14px] border border-line border-t-2 border-t-brand bg-card p-5 shadow-xs transition hover:border-brand/40">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                  Total Lembur
                </p>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-osoft text-brand-dark dark:text-brand">
                  <IconTrendingUp className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
                {idr(summary.totalOvertime)}
              </p>
            </div>
          </section>
        )
      )}

      <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">
            Daftar Rekapitulasi Penggajian
          </h2>
          {!loading && !error && (
            <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-mute tabular-nums">
              {payrolls.length} rekapitulasi
            </span>
          )}
        </div>

        {loading && (
          <p className="py-10 text-center text-sm text-mute">
            Memuat daftar penggajian...
          </p>
        )}

        {!loading && !error && !filterDateError && payrolls.length === 0 && (
          <div className="grid justify-items-center gap-3 py-14 text-center">
            <h3 className="font-display text-xl font-semibold text-ink">
              Belum ada rekap penggajian
            </h3>
            <p className="max-w-md text-sm text-mute">
              Belum ada rekapitulasi untuk filter atau periode yang
              dipilih.
            </p>
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-brand px-5 py-2.5 text-sm font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark"
            >
              <IconPlus className="h-4 w-4" />
              <span>Buat Rekap Penggajian</span>
            </button>
          </div>
        )}

        {!loading && !error && payrolls.length > 0 && (
          <div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                  <th className="border-b border-line px-3 py-3">Proyek</th>
                  <th className="border-b border-line px-3 py-3">Periode</th>
                  <th className="border-b border-line px-3 py-3 text-right">
                    Pekerja
                  </th>
                  <th className="border-b border-line px-3 py-3 text-right">
                    Total Penggajian
                  </th>
                  <th className="border-b border-line px-3 py-3">Dibuat</th>
                  <th className="border-b border-line px-3 py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {payrolls.map((payroll) => (
                  <tr key={payroll.id} className="transition hover:bg-surface/70">
                    <td className="border-b border-line px-3 py-4 font-semibold text-ink">
                      {payroll.project.name}
                    </td>
                    <td className="border-b border-line px-3 py-4 whitespace-nowrap">
                      {formatDateId(payroll.startDate)} sampai{" "}
                      {formatDateId(payroll.endDate)}
                    </td>
                    <td className="border-b border-line px-3 py-4 text-right whitespace-nowrap tabular-nums">
                      {payroll.details.length} pekerja
                    </td>
                    <td className="border-b border-line px-3 py-4 text-right font-semibold text-g1 whitespace-nowrap tabular-nums">
                      {idr(getPayrollRowTotal(payroll))}
                    </td>
                    <td className="border-b border-line px-3 py-4 whitespace-nowrap text-mute">
                      {formatDateId(payroll.createdAt)}
                    </td>
                    <td className="border-b border-line px-3 py-4 text-right whitespace-nowrap">
                      <Link
                        href={`/dashboard/payroll/${payroll.id}`}
                        className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-g1 shadow-xs transition hover:bg-gsoft"
                      >
                        Lihat rincian
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">
            {payrolls.map((payroll) => (
              <article key={payroll.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-semibold text-ink">{payroll.project.name}</h3>
                  <strong className="shrink-0 text-sm text-g1 tabular-nums">{idr(getPayrollRowTotal(payroll))}</strong>
                </div>
                <dl className="grid gap-2 border-t border-line pt-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs font-semibold text-mute">Periode</dt><dd className="mt-0.5">{formatDateId(payroll.startDate)} sampai {formatDateId(payroll.endDate)}</dd></div>
                  <div><dt className="text-xs font-semibold text-mute">Pekerja</dt><dd className="mt-0.5">{payroll.details.length} pekerja</dd></div>
                  <div><dt className="text-xs font-semibold text-mute">Tanggal dibuat</dt><dd className="mt-0.5">{formatDateId(payroll.createdAt)}</dd></div>
                </dl>
                <Link
                  href={`/dashboard/payroll/${payroll.id}`}
                  className="w-fit rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-g1 shadow-xs transition hover:bg-gsoft"
                >
                  Lihat rincian
                </Link>
              </article>
            ))}
          </div>
          </div>
        )}
      </section>

      {dialogOpen && (
        <GeneratePayrollDialog
          projects={projects}
          defaultProjectId={filterProjectId || undefined}
          onClose={() => setDialogOpen(false)}
          onSuccess={handleGenerated}
        />
      )}
    </div>
  );
}

export default function DashboardPayrollPage() {
  return (
    <DirectorGuard>
      <PayrollManagementContent />
    </DirectorGuard>
  );
}
