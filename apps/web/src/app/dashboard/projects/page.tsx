"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Dialog } from "@/components/Dialog";
import { useAuth } from "@/features/auth/user-context";
import {
  deleteProject,
  getProjects,
  type Project,
} from "@/features/projects/api";
import { idr } from "@/lib/api";
import { formatDateId, remainingDaysLabel } from "@/lib/dates";
import {
  PROJECT_STATUS_CLASSES,
  PROJECT_STATUS_LABEL,
} from "@/lib/labels";
import { IconPlus, IconSearch, IconTrash } from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2 text-sm font-normal text-ink shadow-xs transition focus:border-g3";

export default function ProjectsListPage() {
  const { user } = useAuth();
  const isDirector = user?.role === "DIRECTOR";

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    getProjects()
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat daftar proyek",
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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.supervisor.name.toLowerCase().includes(q) ||
        p.supervisor.email.toLowerCase().includes(q),
    );
  }, [projects, search]);

  async function handleDelete() {
    if (!confirmTarget || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteProject(confirmTarget.id);
      setProjects((prev) => prev.filter((p) => p.id !== confirmTarget.id));
      setConfirmTarget(null);
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : "Gagal menghapus proyek",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-[1150px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            {isDirector ? "Proyek" : "Proyek Saya"}
          </h1>
          <p className="mt-1 text-sm text-mute">
            {isDirector
              ? "Daftar seluruh proyek perusahaan dan penanggung jawabnya."
              : "Daftar proyek yang ditugaskan kepada Anda."}
          </p>
        </div>

        {isDirector && (
          <Link
            href="/dashboard/projects/new"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark"
          >
            <IconPlus className="h-4 w-4" />
            <span>Proyek Baru</span>
          </Link>
        )}
      </header>

      {/* Search bar */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-card p-4 shadow-xs">
        <div className="relative w-full sm:max-w-sm">
          <IconSearch className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-mute" />
          <input
            type="search"
            aria-label="Cari proyek atau supervisor"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama proyek atau supervisor..."
            className={`${field} w-full pl-9`}
          />
        </div>
        {!loading && !error && (
          <span className="text-xs font-medium text-mute tabular-nums">
            Menampilkan {filtered.length} dari {projects.length} proyek
          </span>
        )}
      </section>

      <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
        {loading && (
          <p className="py-10 text-center text-sm text-mute">
            Memuat daftar proyek...
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border-l-4 border-brand bg-osoft p-4 text-sm text-ink"
          >
            {error}
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <div className="grid justify-items-center gap-3 py-14 text-center">
            <h2 className="font-display text-xl font-semibold text-ink">
              {projects.length === 0
                ? "Belum ada proyek"
                : "Proyek tidak ditemukan"}
            </h2>
            <p className="max-w-md text-sm text-mute">
              {projects.length === 0
                ? isDirector
                  ? "Buat proyek pertama untuk mulai memantau progres dan keuangan."
                  : "Hubungi Director untuk menugaskan proyek kepada Anda."
                : "Coba ubah kata kunci pencarian Anda."}
            </p>
            {projects.length === 0 && isDirector && (
              <Link
                href="/dashboard/projects/new"
                className="mt-1 inline-flex items-center gap-1.5 rounded-[10px] bg-brand px-5 py-2.5 text-sm font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark"
              >
                <IconPlus className="h-4 w-4" />
                <span>Proyek Baru</span>
              </Link>
            )}
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-surface/80 text-left text-xs font-semibold uppercase tracking-wide text-mute">
                  <th className="border-b border-line px-3 py-3">Proyek</th>
                  <th className="border-b border-line px-3 py-3">Supervisor</th>
                  <th className="border-b border-line px-3 py-3">Periode</th>
                  {isDirector && (
                    <th className="border-b border-line px-3 py-3 text-right">
                      Nilai Kontrak
                    </th>
                  )}
                  <th className="border-b border-line px-3 py-3 text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((project) => (
                  <tr key={project.id} className="transition hover:bg-surface/70">
                    <td className="border-b border-line px-3 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/dashboard/projects/${project.id}${isDirector ? "" : "/attendance"}`}
                          className="font-semibold text-g1 hover:underline"
                        >
                          {project.name}
                        </Link>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${PROJECT_STATUS_CLASSES[project.status]}`}>
                          {PROJECT_STATUS_LABEL[project.status]}
                        </span>
                      </div>
                      {project.description && (
                        <p className="mt-1 line-clamp-2 max-w-sm text-xs text-mute">
                          {project.description}
                        </p>
                      )}
                    </td>
                    <td className="border-b border-line px-3 py-4">
                      <div>{project.supervisor.name}</div>
                      <span className="text-xs text-mute">
                        {project.supervisor.email}
                      </span>
                    </td>
                    <td className="border-b border-line px-3 py-4 whitespace-nowrap">
                      <div>
                        {formatDateId(project.startDate)} sampai{" "}
                        {formatDateId(project.endDate)}
                      </div>
                      <span className="text-xs font-medium text-g2">
                        {remainingDaysLabel(project.endDate)}
                      </span>
                    </td>
                    {isDirector && (
                      <td className="border-b border-line px-3 py-4 text-right whitespace-nowrap font-medium tabular-nums">
                        <div>{idr(Number(project.contractValue))}</div>
                        <span className="text-xs font-normal text-mute">
                          Modal awal: {idr(Number(project.initialCapital))}
                        </span>
                      </td>
                    )}
                    <td className="border-b border-line px-3 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          href={`/dashboard/projects/${project.id}${isDirector ? "" : "/attendance"}`}
                          className="rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-g1 shadow-xs transition hover:bg-gsoft"
                        >
                          Buka Ruang Kerja
                        </Link>
                        {isDirector && (
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError("");
                              setConfirmTarget(project);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
                          >
                            <IconTrash className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && filtered.length > 0 && (
          <div className="grid gap-3 md:hidden">
            {filtered.map((project) => (
              <article key={project.id} className="grid gap-3 rounded-xl border border-line bg-surface/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/dashboard/projects/${project.id}${isDirector ? "" : "/attendance"}`}
                      className="font-display text-lg font-semibold text-g1 hover:underline"
                    >
                      {project.name}
                    </Link>
                    {project.description && <p className="mt-1 text-xs text-mute">{project.description}</p>}
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${PROJECT_STATUS_CLASSES[project.status]}`}>
                    {PROJECT_STATUS_LABEL[project.status]}
                  </span>
                </div>
                <dl className="grid gap-2 border-t border-line pt-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-mute">Supervisor</dt>
                    <dd className="mt-0.5 text-ink">{project.supervisor.name}</dd>
                    <dd className="break-all text-xs text-mute">{project.supervisor.email}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-mute">Periode</dt>
                    <dd className="mt-0.5 text-ink">{formatDateId(project.startDate)} sampai {formatDateId(project.endDate)}</dd>
                    <dd className="text-xs font-medium text-g2">{remainingDaysLabel(project.endDate)}</dd>
                  </div>
                  {isDirector && (
                    <div>
                      <dt className="text-xs font-semibold text-mute">Nilai kontrak</dt>
                      <dd className="mt-0.5 font-semibold text-ink tabular-nums">{idr(Number(project.contractValue))}</dd>
                      <dd className="text-xs text-mute tabular-nums">Modal awal: {idr(Number(project.initialCapital))}</dd>
                    </div>
                  )}
                </dl>
                <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                  <Link
                    href={`/dashboard/projects/${project.id}${isDirector ? "" : "/attendance"}`}
                    className="rounded-lg border border-line bg-card px-3 py-2 text-xs font-semibold text-g1 shadow-xs transition hover:bg-gsoft"
                  >
                    Buka Ruang Kerja
                  </Link>
                  {isDirector && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError("");
                        setConfirmTarget(project);
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {confirmTarget && (
        <Dialog
          labelledBy="delete-project-title"
          closeOnEscape={!deleting}
          onClose={() => setConfirmTarget(null)}
        >
          <div className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl">
            <h2 id="delete-project-title" className="font-display text-xl font-semibold">
              Hapus Proyek?
            </h2>
            <p className="mt-2 text-sm text-mute">
              Anda yakin ingin menghapus proyek{" "}
              <strong className="text-ink">{confirmTarget.name}</strong>?
              Tindakan ini tidak dapat dibatalkan.
            </p>

            {deleteError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border-l-4 border-brand bg-osoft p-2.5 text-xs text-ink"
              >
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmTarget(null)}
                className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
