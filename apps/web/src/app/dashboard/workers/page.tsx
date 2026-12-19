"use client";

import { useEffect, useState } from "react";
import { DirectorGuard } from "@/components/RoleShell";
import { Dialog } from "@/components/Dialog";
import {
  createWorker,
  getWorkers,
  updateWorker,
  type Worker,
} from "@/features/operations/api";
import { idr } from "@/lib/api";
import { IconEdit, IconPlus } from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2 text-sm font-normal text-ink shadow-xs transition focus:border-g3";

function WorkersManagementContent() {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Add Worker Modal
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [defaultJobTitle, setDefaultJobTitle] = useState("");
  const [defaultDailyWage, setDefaultDailyWage] = useState("150000");
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  async function refresh() {
    const list = await getWorkers();
    setWorkers(list);
  }

  useEffect(() => {
    let active = true;
    getWorkers()
      .then((list) => {
        if (active) setWorkers(list);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat daftar pekerja",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setModalError("");
    try {
      await createWorker({
        name: name.trim(),
        phone: phone.trim() || undefined,
        defaultJobTitle: defaultJobTitle.trim() || undefined,
        defaultDailyWage: defaultDailyWage.trim() || undefined,
      });
      setShowAdd(false);
      setName("");
      setPhone("");
      setDefaultJobTitle("");
      setDefaultDailyWage("150000");
      setSuccessMsg("Pekerja baru berhasil ditambahkan.");
      await refresh();
    } catch (err: unknown) {
      setModalError(
        err instanceof Error ? err.message : "Gagal menambahkan pekerja",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleActive(worker: Worker) {
    try {
      await updateWorker(worker.id, { isActive: !worker.isActive });
      await refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Gagal mengubah status pekerja",
      );
    }
  }

  async function handleSaveWorker(e: React.FormEvent) {
    e.preventDefault();
    if (!editingWorker || busy) return;
    setBusy(true);
    setModalError("");
    try {
      await updateWorker(editingWorker.id, {
        name: editingWorker.name.trim(),
        phone: editingWorker.phone || "",
        defaultJobTitle: editingWorker.defaultJobTitle || "",
        defaultDailyWage: editingWorker.defaultDailyWage,
      });
      setEditingWorker(null);
      setSuccessMsg("Data pekerja berhasil diperbarui.");
      await refresh();
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : "Gagal memperbarui pekerja");
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto grid max-w-[1150px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Pekerja
          </h1>
          <p className="mt-1 text-sm text-mute">
            Kelola daftar pekerja lapangan yang tersedia untuk presensi proyek.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setModalError("");
            setShowAdd(true);
          }}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark"
        >
          <IconPlus className="h-4 w-4" />
          <span>Tambah Pekerja</span>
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
        {loading ? (
          <p className="py-10 text-center text-sm text-mute">
            Memuat daftar pekerja...
          </p>
        ) : workers.length === 0 ? (
          <p className="py-12 text-center text-sm text-mute">
            Belum ada pekerja terdaftar.
          </p>
        ) : (
          <div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                  <th className="border-b border-line px-3 py-3">Nama</th>
                  <th className="border-b border-line px-3 py-3">Telepon</th>
                  <th className="border-b border-line px-3 py-3">
                    Jabatan Default
                  </th>
                  <th className="border-b border-line px-3 py-3 text-right">
                    Upah Default
                  </th>
                  <th className="border-b border-line px-3 py-3">Status</th>
                  <th className="border-b border-line px-3 py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {workers.map((w) => (
                  <tr key={w.id} className="transition hover:bg-surface/70">
                    <td className="border-b border-line px-3 py-3.5 font-semibold text-ink">
                      {w.name}
                    </td>
                    <td className="border-b border-line px-3 py-3.5 text-mute">
                      {w.phone ?? "-"}
                    </td>
                    <td className="border-b border-line px-3 py-3.5">
                      {w.defaultJobTitle ?? "-"}
                    </td>
                    <td className="border-b border-line px-3 py-3.5 text-right whitespace-nowrap tabular-nums">
                      {idr(Number(w.defaultDailyWage))}
                    </td>
                    <td className="border-b border-line px-3 py-3.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          w.isActive
                            ? "border-g1/25 bg-gsoft text-g1"
                            : "border-line bg-surface text-mute"
                        }`}
                      >
                        {w.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="border-b border-line px-3 py-3.5 text-right whitespace-nowrap">
                        <button type="button" onClick={() => { setModalError(""); setEditingWorker(w); }} className="mr-2 inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface"><IconEdit className="h-3.5 w-3.5" /><span>Edit</span></button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(w)}
                        className="cursor-pointer rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-ink shadow-xs transition hover:bg-surface"
                      >
                        {w.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid gap-3 md:hidden">
            {workers.map((worker) => (
              <article key={worker.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-display text-lg font-semibold text-ink">{worker.name}</h2>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${worker.isActive ? "border-g1/25 bg-gsoft text-g1" : "border-line bg-surface text-mute"}`}>
                    {worker.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
                <dl className="grid gap-2 border-t border-line pt-3 text-sm sm:grid-cols-2">
                  <div><dt className="text-xs font-semibold text-mute">Telepon</dt><dd className="mt-0.5">{worker.phone ?? "-"}</dd></div>
                  <div><dt className="text-xs font-semibold text-mute">Jabatan default</dt><dd className="mt-0.5">{worker.defaultJobTitle ?? "-"}</dd></div>
                  <div><dt className="text-xs font-semibold text-mute">Upah harian default</dt><dd className="mt-0.5 font-medium tabular-nums">{idr(Number(worker.defaultDailyWage))}</dd></div>
                </dl>
                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  <button type="button" onClick={() => { setModalError(""); setEditingWorker(worker); }} className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-ink shadow-xs hover:bg-surface"><IconEdit className="h-3.5 w-3.5" /><span>Edit</span></button>
                  <button type="button" onClick={() => handleToggleActive(worker)} className="cursor-pointer rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-ink shadow-xs hover:bg-surface">
                    {worker.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </article>
            ))}
          </div>
          </div>
        )}
      </section>

      {showAdd && (
        <Dialog
          labelledBy="add-worker-title"
          closeOnEscape={!busy}
          onClose={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl"
          >
            <h2 id="add-worker-title" className="font-display text-xl font-semibold">Tambah Pekerja</h2>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-xs font-semibold">
                Nama Pekerja
                <input
                  className={field}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  required
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Upah Default Harian (Rupiah)
                <input className={field} type="number" min="0" step="1" value={defaultDailyWage} onChange={(e) => setDefaultDailyWage(e.target.value)} />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Nomor Telepon (Opsional)
                <input
                  className={field}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Jabatan Default (Opsional)
                <input
                  className={field}
                  value={defaultJobTitle}
                  onChange={(e) => setDefaultJobTitle(e.target.value)}
                  placeholder="Tukang taman"
                />
              </label>
            </div>

            {modalError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border-l-4 border-brand bg-osoft p-2.5 text-xs text-ink"
              >
                {modalError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowAdd(false)}
                className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="cursor-pointer rounded-[10px] bg-brand px-5 py-2 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {editingWorker && (
        <Dialog
          labelledBy="edit-worker-title"
          closeOnEscape={!busy}
          onClose={() => setEditingWorker(null)}
        >
          <form onSubmit={handleSaveWorker} className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl">
            <h2 id="edit-worker-title" className="font-display text-xl font-semibold">Edit Pekerja</h2>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-xs font-semibold">Nama Pekerja<input className={field} minLength={2} required value={editingWorker.name} onChange={(e) => setEditingWorker({ ...editingWorker, name: e.target.value })} /></label>
              <label className="grid gap-1 text-xs font-semibold">Nomor Telepon<input className={field} value={editingWorker.phone ?? ""} onChange={(e) => setEditingWorker({ ...editingWorker, phone: e.target.value || null })} /></label>
              <label className="grid gap-1 text-xs font-semibold">Jabatan Default<input className={field} value={editingWorker.defaultJobTitle ?? ""} onChange={(e) => setEditingWorker({ ...editingWorker, defaultJobTitle: e.target.value || null })} /></label>
              <label className="grid gap-1 text-xs font-semibold">Upah Default Harian<input className={`${field} tabular-nums`} type="number" min="0" step="1" required value={editingWorker.defaultDailyWage} onChange={(e) => setEditingWorker({ ...editingWorker, defaultDailyWage: e.target.value })} /></label>
            </div>
            {modalError && <p role="alert" className="mt-3 rounded-lg border-l-4 border-brand bg-osoft p-2.5 text-xs text-ink">{modalError}</p>}
            <div className="mt-5 flex justify-end gap-2.5">
              <button type="button" disabled={busy} onClick={() => setEditingWorker(null)} className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50">Batal</button>
              <button type="submit" disabled={busy} className="cursor-pointer rounded-[10px] bg-brand px-5 py-2 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Menyimpan..." : "Simpan"}</button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

export default function WorkersPage() {
  return (
    <DirectorGuard>
      <WorkersManagementContent />
    </DirectorGuard>
  );
}
