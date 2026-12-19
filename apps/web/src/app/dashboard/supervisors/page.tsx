"use client";

import { useEffect, useState } from "react";
import { DirectorGuard } from "@/components/RoleShell";
import { Dialog } from "@/components/Dialog";
import { getSupervisors, type SupervisorOption } from "@/features/projects/api";
import { createSupervisor } from "@/features/operations/api";
import { IconPlus } from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2 text-sm font-normal text-ink shadow-xs transition focus:border-g3";

function SupervisorsManagementContent() {
  const [supervisors, setSupervisors] = useState<SupervisorOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState("");

  async function refresh() {
    const list = await getSupervisors();
    setSupervisors(list);
  }

  useEffect(() => {
    let active = true;
    getSupervisors()
      .then((list) => {
        if (active) setSupervisors(list);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat daftar supervisor",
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
      await createSupervisor({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      setShowAdd(false);
      setName("");
      setEmail("");
      setPassword("");
      setSuccessMsg("Akun Supervisor berhasil dibuat.");
      await refresh();
    } catch (err: unknown) {
      setModalError(
        err instanceof Error ? err.message : "Gagal membuat akun supervisor",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-[1150px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Supervisor
          </h1>
          <p className="mt-1 text-sm text-mute">
            Kelola akun Supervisor lapangan yang bertanggung jawab atas proyek.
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
          <span>Tambah Supervisor</span>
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
            Memuat daftar supervisor...
          </p>
        ) : supervisors.length === 0 ? (
          <p className="py-12 text-center text-sm text-mute">
            Belum ada akun supervisor terdaftar.
          </p>
        ) : (
          <div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                  <th className="border-b border-line px-3 py-3">Nama</th>
                  <th className="border-b border-line px-3 py-3">Email</th>
                </tr>
              </thead>
              <tbody>
                {supervisors.map((s) => (
                  <tr key={s.id} className="transition hover:bg-surface/70">
                    <td className="border-b border-line px-3 py-3.5 font-semibold text-ink">
                      {s.name}
                    </td>
                    <td className="border-b border-line px-3 py-3.5 text-mute">
                      {s.email}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="grid gap-3 md:hidden">
            {supervisors.map((supervisor) => (
              <li key={supervisor.id} className="rounded-xl border border-line bg-surface/50 p-4">
                <p className="font-display text-lg font-semibold text-ink">{supervisor.name}</p>
                <p className="mt-1 break-all text-sm text-mute">{supervisor.email}</p>
              </li>
            ))}
          </ul>
          </div>
        )}
      </section>

      {showAdd && (
        <Dialog
          labelledBy="add-supervisor-title"
          closeOnEscape={!busy}
          onClose={() => setShowAdd(false)}
        >
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl"
          >
            <h2 id="add-supervisor-title" className="font-display text-xl font-semibold">
              Tambah Supervisor
            </h2>
            <div className="mt-4 grid gap-3">
              <label className="grid gap-1 text-xs font-semibold">
                Nama Lengkap
                <input
                  className={field}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  minLength={2}
                  required
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Email
                <input
                  type="email"
                  className={field}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="supervisor@reaksi-corp.com"
                  required
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                Kata Sandi (min. 8 karakter)
                <input
                  type="password"
                  className={field}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  required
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
    </div>
  );
}

export default function SupervisorsPage() {
  return (
    <DirectorGuard>
      <SupervisorsManagementContent />
    </DirectorGuard>
  );
}
