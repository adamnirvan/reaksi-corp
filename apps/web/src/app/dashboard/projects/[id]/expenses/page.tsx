"use client";

import { useCallback, useEffect, useState } from "react";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import { Dialog } from "@/components/Dialog";
import { useAuth } from "@/features/auth/user-context";
import {
  confirmDailyExpenses,
  getDailyReportCompleteness,
} from "@/features/daily-reports/api";
import {
  createDailyExpense,
  getExpenses,
  type ExpenseCategory,
  type ExpenseRecordItem,
} from "@/features/operations/api";
import { idr } from "@/lib/api";
import { formatDateId, todayIso } from "@/lib/dates";
import { EXPENSE_CATEGORY_LABEL } from "@/lib/labels";
import { IconCheck, IconPlus, IconTrash } from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2 text-sm font-normal text-ink shadow-xs transition focus:border-g3 disabled:cursor-not-allowed disabled:bg-surface disabled:text-mute";

interface ExpenseDraft {
  category: ExpenseCategory;
  description: string;
  amount: string;
}

export default function ProjectExpensesPage() {
  const project = useProjectWorkspace();
  const { user } = useAuth();
  const isSupervisor = user?.role === "SUPERVISOR";

  const [date, setDate] = useState<string>(todayIso());
  const [expenses, setExpenses] = useState<ExpenseRecordItem[]>([]);
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [rows, setRows] = useState<ExpenseDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const fetchDayData = useCallback(async () => {
    const [list, completeness] = await Promise.all([
      getExpenses(project.id, date),
      getDailyReportCompleteness(project.id, date, date).catch(() => null),
    ]);
    setExpenses(list);
    setIsConfirmed(Boolean(completeness?.days[0]?.expensesConfirmed));
  }, [project.id, date]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getExpenses(project.id, date),
      getDailyReportCompleteness(project.id, date, date).catch(() => null),
    ])
      .then(([list, completeness]) => {
        if (!active) return;
        setExpenses(list);
        setIsConfirmed(Boolean(completeness?.days[0]?.expensesConfirmed));
        setError("");
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat catatan pengeluaran",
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
    setModalError("");
    setRows([{ category: "MATERIAL", description: "", amount: "" }]);
    setShowModal(true);
  }

  function updateRow(index: number, patch: Partial<ExpenseDraft>) {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  }

  function removeRow(index: number) {
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    for (let i = 0; i < rows.length; i++) {
      const amount = Number(rows[i].amount.trim());
      if (!Number.isFinite(amount) || amount <= 0) {
        setModalError(
          `Nominal pada baris ${i + 1} harus lebih besar dari Rp0.`,
        );
        return;
      }
    }
    setBusy(true);
    setModalError("");
    try {
      await createDailyExpense({
        projectId: project.id,
        date,
        records: rows.map((r) => ({
          category: r.category,
          description: r.description.trim(),
          amount: r.amount.trim(),
        })),
      });
      setShowModal(false);
      setSuccessMsg(
        `Pengeluaran tanggal ${formatDateId(date)} berhasil disimpan.`,
      );
      await fetchDayData();
    } catch (err: unknown) {
      setModalError(
        err instanceof Error ? err.message : "Gagal menyimpan pengeluaran",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmExpenses() {
    if (confirming) return;
    setConfirming(true);
    setConfirmError("");
    try {
      await confirmDailyExpenses(project.id, date);
      setIsConfirmed(true);
      setShowConfirmModal(false);
      setSuccessMsg(
        `Pengeluaran ${formatDateId(date)} berhasil dikonfirmasi${expenses.length === 0 ? " sebagai nihil" : ""}.`,
      );
      await fetchDayData();
    } catch (err: unknown) {
      setConfirmError(
        err instanceof Error
          ? err.message
          : "Gagal mengonfirmasi pengeluaran",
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
              Pengeluaran Proyek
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
            Pengeluaran kas aktual pada tanggal {formatDateId(date)}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            aria-label="Tanggal Pengeluaran"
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconPlus className="h-4 w-4" />
              <span>Tambah Pengeluaran</span>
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
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-line bg-card px-4 py-2 text-sm font-semibold text-ink shadow-xs transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              <IconCheck className="h-4 w-4" />
              <span>
                {isConfirmed
                  ? "Sudah Dikonfirmasi"
                  : confirming
                    ? "Mengonfirmasi..."
                    : "Konfirmasi Pengeluaran"}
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
          Memuat data pengeluaran...
        </p>
      ) : expenses.length === 0 ? (
        <div className="py-12 text-center">
          <p className="text-sm text-mute">
            Belum ada pengeluaran untuk tanggal {formatDateId(date)}.
          </p>
        </div>
      ) : (
        <div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                  <th className="border-b border-line px-3 py-2.5">Kategori</th>
                  <th className="border-b border-line px-3 py-2.5">Deskripsi</th>
                  <th className="border-b border-line px-3 py-2.5 text-right">
                    Nominal
                  </th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((item) => (
                  <tr key={item.id} className="transition hover:bg-surface/70">
                    <td className="border-b border-line px-3 py-3">
                      <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold">
                        {EXPENSE_CATEGORY_LABEL[item.category]}
                      </span>
                    </td>
                    <td className="border-b border-line px-3 py-3">
                      {item.description}
                    </td>
                    <td className="border-b border-line px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                      {idr(Number(item.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">
            {expenses.map((item) => (
              <article
                key={item.id}
                className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-semibold text-ink">
                    {EXPENSE_CATEGORY_LABEL[item.category]}
                  </span>
                  <strong className="shrink-0 text-right text-sm text-ink tabular-nums">
                    {idr(Number(item.amount))}
                  </strong>
                </div>
                <p className="border-t border-line pt-3 text-sm text-ink">
                  {item.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {showConfirmModal && (
        <Dialog
          labelledBy="confirm-expenses-title"
          closeOnEscape={!confirming}
          onClose={() => setShowConfirmModal(false)}
        >
          <div className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl">
            <h3
              id="confirm-expenses-title"
              className="font-display text-xl font-semibold text-ink"
            >
              Konfirmasi Pengeluaran Harian?
            </h3>
            <p className="mt-2 text-sm text-mute">
              {expenses.length === 0
                ? `Belum ada pengeluaran tercatat pada ${formatDateId(date)}. Pengeluaran akan dikonfirmasi sebagai nihil (0 transaksi).`
                : `Anda akan mengonfirmasi ${expenses.length} catatan pengeluaran proyek pada tanggal ${formatDateId(date)}.`}
            </p>
            <p className="mt-2 text-xs text-mute">
              Jika ada pengeluaran baru yang ditambahkan setelah konfirmasi,
              status konfirmasi akan otomatis dibatalkan untuk ditinjau ulang.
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
                onClick={handleConfirmExpenses}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-action-ink transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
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
          labelledBy="expense-dialog-title"
          closeOnEscape={!busy}
          onClose={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl rounded-[14px] border border-line bg-card p-6 shadow-xl"
          >
            <h3
              id="expense-dialog-title"
              className="font-display text-xl font-semibold"
            >
              Tambah Pengeluaran ({formatDateId(date)})
            </h3>

            <div className="mt-4 grid max-h-[60vh] gap-4 overflow-y-auto pr-1">
              {rows.map((row, idx) => (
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

                  <label className="grid gap-1 text-xs font-semibold">
                    Kategori
                    <select
                      className={field}
                      value={row.category}
                      onChange={(e) =>
                        updateRow(idx, {
                          category: e.target.value as ExpenseCategory,
                        })
                      }
                    >
                      <option value="MATERIAL">Material</option>
                      <option value="OPERATIONAL">Operasional</option>
                      <option value="TRANSPORTATION">Transportasi</option>
                      <option value="CONSUMPTION">Konsumsi</option>
                      <option value="MAINTENANCE">Pemeliharaan</option>
                      <option value="OTHER">Lainnya</option>
                    </select>
                  </label>

                  <label className="grid gap-1 text-xs font-semibold">
                    Deskripsi
                    <input
                      className={field}
                      value={row.description}
                      onChange={(e) =>
                        updateRow(idx, { description: e.target.value })
                      }
                      placeholder="Pembelian tanah taman"
                      required
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-semibold">
                    Nominal (Rp)
                    <input
                      className={field}
                      inputMode="numeric"
                      pattern="^\d+(\.\d{1,2})?$"
                      value={row.amount}
                      onChange={(e) =>
                        updateRow(idx, { amount: e.target.value })
                      }
                      placeholder="500000"
                      required
                    />
                  </label>
                </div>
              ))}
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
                onClick={() =>
                  setRows((prev) => [
                    ...prev,
                    { category: "MATERIAL", description: "", amount: "" },
                  ])
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-g1 shadow-xs transition hover:bg-gsoft"
              >
                <IconPlus className="h-3.5 w-3.5" />
                <span>Baris Pengeluaran</span>
              </button>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowModal(false)}
                  className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-[10px] bg-brand px-5 py-2 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? "Menyimpan..." : "Simpan Pengeluaran"}
                </button>
              </div>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
