"use client";

import { useCallback, useEffect, useState } from "react";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import { Dialog } from "@/components/Dialog";
import { confirmDailyExpenses } from "@/features/daily-reports/api";
import {
  createDailyExpense,
  getExpenses,
  type ExpenseCategory,
  type ExpenseRecordItem,
} from "@/features/operations/api";
import { idr } from "@/lib/api";
import { formatDateId, todayIso } from "@/lib/dates";
import { EXPENSE_CATEGORY_LABEL } from "@/lib/labels";

const field =
  "rounded-[10px] border border-line bg-white px-3 py-2 text-sm font-normal focus:border-g3";

interface ExpenseDraft {
  category: ExpenseCategory;
  description: string;
  amount: string;
}

export default function ProjectExpensesPage() {
  const project = useProjectWorkspace();

  const [date, setDate] = useState<string>(todayIso());
  const [expenses, setExpenses] = useState<ExpenseRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [confirming, setConfirming] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [rows, setRows] = useState<ExpenseDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  const fetchExpenses = useCallback(async () => {
    const list = await getExpenses(project.id, date);
    setExpenses(list);
  }, [project.id, date]);

  useEffect(() => {
    let active = true;
    getExpenses(project.id, date)
      .then((list) => {
        if (!active) return;
        setExpenses(list);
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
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
      await fetchExpenses();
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
    setError("");
    try {
      await confirmDailyExpenses(project.id, date);
      setSuccessMsg(`Pengeluaran ${formatDateId(date)} berhasil dikonfirmasi${expenses.length === 0 ? " sebagai nihil" : ""}.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengonfirmasi pengeluaran");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <section className="rounded-[14px] border border-line bg-white p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">
            Pengeluaran Proyek
          </h2>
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
              setDate(e.target.value);
            }}
            className={field}
          />
          <button
            type="button"
            onClick={openModal}
            disabled={project.status === "COMPLETED"}
            hidden={project.status === "COMPLETED"}
            className="cursor-pointer rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:opacity-50"
          >
            Tambah Pengeluaran
          </button>
          {project.status !== "COMPLETED" && (
            <button
              type="button"
              onClick={handleConfirmExpenses}
              disabled={loading || confirming}
              className="cursor-pointer rounded-[10px] border border-line bg-white px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
            >
              {confirming ? "Mengonfirmasi..." : "Konfirmasi Pengeluaran"}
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
              <tr className="text-left text-mute">
                <th className="border-b border-line px-3 py-2.5">Kategori</th>
                <th className="border-b border-line px-3 py-2.5">Deskripsi</th>
                <th className="border-b border-line px-3 py-2.5 text-right">
                  Nominal
                </th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((item) => (
                <tr key={item.id} className="hover:bg-gsoft/40">
                  <td className="border-b border-line px-3 py-3">
                    <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-semibold">
                      {EXPENSE_CATEGORY_LABEL[item.category]}
                    </span>
                  </td>
                  <td className="border-b border-line px-3 py-3">
                    {item.description}
                  </td>
                  <td className="border-b border-line px-3 py-3 text-right font-medium">
                    {idr(Number(item.amount))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 md:hidden">
          {expenses.map((item) => (
            <article key={item.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold text-ink">
                  {EXPENSE_CATEGORY_LABEL[item.category]}
                </span>
                <strong className="text-right text-sm text-ink">{idr(Number(item.amount))}</strong>
              </div>
              <p className="border-t border-line pt-3 text-sm text-ink">{item.description}</p>
            </article>
          ))}
        </div>
        </div>
      )}

      {showModal && (
        <Dialog
          labelledBy="expense-dialog-title"
          closeOnEscape={!busy}
          onClose={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl rounded-[14px] border border-line bg-white p-6 shadow-xl"
          >
            <h3 id="expense-dialog-title" className="font-display text-xl font-semibold">
              Tambah Pengeluaran ({formatDateId(date)})
            </h3>

            <div className="mt-4 grid max-h-[60vh] gap-4 overflow-y-auto pr-1">
              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid gap-3 rounded-lg border border-line bg-surface p-4"
                >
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
                className="mt-3 rounded-lg bg-osoft p-2.5 text-xs text-ink"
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
                className="cursor-pointer rounded-lg border border-line px-3 py-2 text-xs font-semibold text-g1 hover:bg-gsoft"
              >
                + Baris Pengeluaran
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
                  className="cursor-pointer rounded-[10px] bg-brand px-5 py-2 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:opacity-60"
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
