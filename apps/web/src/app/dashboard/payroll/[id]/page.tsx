"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DirectorGuard } from "@/components/RoleShell";
import {
  getPayrollById,
  type PayrollRecord,
} from "@/features/payroll/api";
import { idr } from "@/lib/api";
import { formatDateId } from "@/lib/dates";
import { IconArrowLeft, IconPrinter } from "@/components/Icons";

function PayrollDetailContent() {
  const { id: payrollId } = useParams<{ id: string }>();

  const [payroll, setPayroll] = useState<PayrollRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getPayrollById(payrollId)
      .then((data) => {
        if (active) setPayroll(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat detail payroll",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [payrollId]);

  const totals = payroll?.summary ?? {
    workerCount: payroll?.details.length ?? 0,
    totalWorkDays: 0,
    totalWage: 0,
    totalOvertime: 0,
    totalAmount: 0,
  };

  return (
    <div className="mx-auto grid max-w-[1150px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <Link
            href="/dashboard/payroll"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-g1 hover:underline"
          >
            <IconArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Manajemen Penggajian</span>
          </Link>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
            Detail Penggajian
          </h1>
          <p className="mt-1 text-sm text-mute">
            Rincian penghasilan pekerja sebagai acuan pembayaran tunai di luar
            aplikasi.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={loading || !payroll}
          className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-gbtn px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-gbtn-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          <IconPrinter className="h-4 w-4" />
          <span>Cetak Rekapitulasi Penggajian</span>
        </button>
      </header>

      {loading && (
        <div className="rounded-[14px] border border-line bg-card p-10 text-center text-sm text-mute shadow-xs">
          Memuat detail payroll...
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

      {!loading && payroll && (
        <>
          <div className="hidden border-b-2 border-g1 pb-4 print:block">
            <div className="flex items-start justify-between">
              <div>
                <h1 className="font-display text-2xl font-bold text-g1">
                  REAKSI CORP
                </h1>
                <p className="text-sm font-semibold text-ink">
                  Rekapitulasi Penggajian Pekerja (Acuan Pembayaran Tunai)
                </p>
              </div>
              <div className="text-right text-xs text-mute">
                <p>ID Payroll: {payroll.id}</p>
                <p>Tanggal Rekap: {formatDateId(payroll.createdAt)}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-mute">
              Dokumen ini merupakan rekapitulasi perhitungan gaji sebagai acuan
              pembayaran tunai di luar aplikasi, bukan bukti bahwa pembayaran
              sudah dilakukan.
            </p>
          </div>

          <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs print:bg-white print:text-black">
            <h2 className="font-display text-lg font-semibold text-ink">
            Informasi Penggajian
            </h2>
            <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase text-mute">
                  Nama Proyek
                </p>
                <p className="mt-1 font-semibold text-ink">
                  {payroll.project.name}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-mute">
                  Periode Penggajian
                </p>
                <p className="mt-1 font-semibold text-ink">
                  {formatDateId(payroll.startDate)} sampai{" "}
                  {formatDateId(payroll.endDate)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-mute">
                  Tanggal Dibuat
                </p>
                <p className="mt-1 font-semibold text-ink">
                  {formatDateId(payroll.createdAt)}
                </p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-[14px] border border-line border-t-2 border-t-g1 bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Penggajian
              </p>
              <p className="mt-1 font-display text-xl font-semibold tracking-tight tabular-nums text-g1">
                {idr(totals.totalAmount)}
              </p>
            </div>
            <div className="rounded-[14px] border border-line bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Pekerja
              </p>
              <p className="mt-1 font-display text-xl font-semibold tracking-tight tabular-nums text-ink">
                {totals.workerCount}
              </p>
            </div>
            <div className="rounded-[14px] border border-line bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Hari Kerja
              </p>
              <p className="mt-1 font-display text-xl font-semibold tracking-tight tabular-nums text-ink">
                {totals.totalWorkDays} hari
              </p>
            </div>
            <div className="rounded-[14px] border border-line bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Upah
              </p>
              <p className="mt-1 font-display text-xl font-semibold tracking-tight tabular-nums text-ink">
                {idr(totals.totalWage)}
              </p>
            </div>
            <div className="rounded-[14px] border border-line bg-card p-4 shadow-xs print:bg-white print:text-black">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Lembur
              </p>
              <p className="mt-1 font-display text-xl font-semibold tracking-tight tabular-nums text-ink">
                {idr(totals.totalOvertime)}
              </p>
            </div>
          </section>

          <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs print:bg-white print:text-black">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">
                Rincian Penghasilan Pekerja
              </h2>
              <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-mute tabular-nums">
                {payroll.details.length} pekerja
              </span>
            </div>

            {payroll.details.length === 0 ? (
              <p className="py-8 text-center text-sm text-mute">
                Tidak ada rincian pekerja pada payroll ini.
              </p>
            ) : (
              <div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                      <th className="border-b border-line px-3 py-3">
                        Nama Pekerja
                      </th>
                      <th className="border-b border-line px-3 py-3 text-right">
                        Total Hari Kerja
                      </th>
                      <th className="border-b border-line px-3 py-3 text-right">
                        Total Upah
                      </th>
                      <th className="border-b border-line px-3 py-3 text-right">
                        Total Lembur
                      </th>
                      <th className="border-b border-line px-3 py-3 text-right">
                        Total Penghasilan
                      </th>
                      <th className="border-b border-line px-3 py-3">
                        Catatan
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {payroll.details.map((item) => (
                      <tr key={item.id} className="transition hover:bg-surface/70">
                        <td className="border-b border-line px-3 py-3 font-semibold text-ink">
                          {item.worker.name}
                          {item.worker.phone && (
                            <span className="block text-xs font-normal text-mute">
                              {item.worker.phone}
                            </span>
                          )}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                          {item.totalWorkDays} hari
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                          {idr(Number(item.totalWage))}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right whitespace-nowrap tabular-nums">
                          {idr(Number(item.totalOvertime))}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-right font-semibold text-g1 whitespace-nowrap tabular-nums">
                          {idr(Number(item.totalAmount))}
                        </td>
                        <td className="border-b border-line px-3 py-3 text-mute">
                          {item.note ?? "-"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-surface font-semibold text-ink">
                      <td className="px-3 py-3">Total Keseluruhan</td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        {totals.totalWorkDays} hari
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        {idr(totals.totalWage)}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        {idr(totals.totalOvertime)}
                      </td>
                      <td className="px-3 py-3 text-right text-g1 whitespace-nowrap tabular-nums">
                        {idr(totals.totalAmount)}
                      </td>
                      <td className="px-3 py-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
              <ul className="grid gap-3 md:hidden">
                {payroll.details.map((item) => (
                  <li key={item.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-ink">{item.worker.name}</h3>
                        {item.worker.phone && <p className="mt-0.5 text-xs text-mute">{item.worker.phone}</p>}
                      </div>
                      <strong className="shrink-0 text-sm text-g1 tabular-nums">{idr(Number(item.totalAmount))}</strong>
                    </div>
                    <dl className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
                      <div><dt className="text-xs font-semibold text-mute">Hari kerja</dt><dd className="mt-0.5 tabular-nums">{item.totalWorkDays} hari</dd></div>
                      <div><dt className="text-xs font-semibold text-mute">Upah</dt><dd className="mt-0.5 tabular-nums">{idr(Number(item.totalWage))}</dd></div>
                      <div><dt className="text-xs font-semibold text-mute">Lembur</dt><dd className="mt-0.5 tabular-nums">{idr(Number(item.totalOvertime))}</dd></div>
                      <div><dt className="text-xs font-semibold text-mute">Catatan</dt><dd className="mt-0.5">{item.note ?? "-"}</dd></div>
                    </dl>
                  </li>
                ))}
                <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface p-4 font-semibold text-ink">
                  <span>Total keseluruhan</span>
                  <span className="tabular-nums">{idr(totals.totalAmount)}</span>
                </li>
              </ul>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function DashboardPayrollDetailPage() {
  return (
    <DirectorGuard>
      <PayrollDetailContent />
    </DirectorGuard>
  );
}
