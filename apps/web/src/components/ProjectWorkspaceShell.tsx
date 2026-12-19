"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { Dialog } from "@/components/Dialog";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/features/auth/user-context";
import {
  completeProject,
  getProject,
  startProjectRetention,
  type Project,
} from "@/features/projects/api";
import { formatDateId, remainingDaysLabel } from "@/lib/dates";
import {
  PROJECT_STATUS_CLASSES,
  PROJECT_STATUS_LABEL,
} from "@/lib/labels";
import { IconCalendar, IconReceipt } from "@/components/Icons";

const ProjectWorkspaceContext = createContext<Project | null>(null);

export function useProjectWorkspace(): Project {
  const ctx = useContext(ProjectWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useProjectWorkspace harus digunakan di dalam ProjectWorkspaceShell",
    );
  }
  return ctx;
}

export function ProjectWorkspaceShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { id: projectId } = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { user } = useAuth();
  const isDirector = user?.role === "DIRECTOR";
  const isSupervisor = user?.role === "SUPERVISOR";
  const base = `/dashboard/projects/${projectId}`;
  const isRedirecting = Boolean(
    user && (
      (isSupervisor && pathname === base) ||
      (isDirector && (pathname.startsWith(`${base}/attendance`) || pathname.startsWith(`${base}/expenses`))) ||
      (isSupervisor && pathname.startsWith(`${base}/reports`))
    ),
  );

  useEffect(() => {
    if (!user) return;
    if (isSupervisor && pathname === base) router.replace(`${base}/attendance`);
    if (isDirector && (pathname.startsWith(`${base}/attendance`) || pathname.startsWith(`${base}/expenses`))) router.replace(base);
    if (isSupervisor && pathname.startsWith(`${base}/reports`)) router.replace(`${base}/attendance`);
  }, [user, isSupervisor, isDirector, pathname, projectId, router, base]);

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Lifecycle transition confirmation modal
  const [confirmAction, setConfirmAction] = useState<
    "START_RETENTION" | "COMPLETE" | null
  >(null);
  const [transitionBusy, setTransitionBusy] = useState(false);
  const [transitionError, setTransitionError] = useState("");

  useEffect(() => {
    if (isRedirecting) return;
    const controller = new AbortController();
    getProject(projectId)
      .then((data) => {
        if (!controller.signal.aborted) {
          setProject(data);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setProject(null);
          setError(
            err instanceof Error
              ? err.message
              : "Proyek tidak ditemukan atau tidak memiliki akses",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [projectId, isRedirecting]);

  async function handleConfirmTransition() {
    if (!project || !confirmAction || transitionBusy) return;
    setTransitionBusy(true);
    setTransitionError("");
    try {
      const updated =
        confirmAction === "START_RETENTION"
          ? await startProjectRetention(project.id)
          : await completeProject(project.id);
      setProject(updated);
      setConfirmAction(null);
    } catch (err: unknown) {
      setTransitionError(
        err instanceof Error
          ? err.message
          : "Gagal mengubah status proyek",
      );
    } finally {
      setTransitionBusy(false);
    }
  }

  if (isRedirecting || loading) {
    return (
      <div className="mx-auto grid max-w-[1150px] gap-4">
        <div className="h-28 animate-pulse rounded-[14px] border border-line bg-card shadow-xs" />
        <div className="h-64 animate-pulse rounded-[14px] border border-line bg-card shadow-xs" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="mx-auto grid max-w-[700px] gap-4 rounded-[14px] border border-line bg-card p-8 text-center shadow-xs">
        <h1 className="font-display text-2xl font-semibold text-ink">
          Proyek Tidak Ditemukan
        </h1>
        <p className="text-sm text-mute">
          {error || "ID proyek tidak valid atau Anda tidak memiliki akses."}
        </p>
        <div className="mt-2">
          <Link
            href="/dashboard/projects"
            className="inline-block rounded-lg bg-gbtn px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-gbtn-hover"
          >
            Kembali ke Daftar Proyek
          </Link>
        </div>
      </div>
    );
  }

  const badgeClass = PROJECT_STATUS_CLASSES[project.status];
  const isDailyReportDetail = /^\/dashboard\/projects\/[^/]+\/reports\/[^/]+$/.test(pathname);
  const workspaceBase = `/dashboard/projects/${project.id}`;
  const tabs = isDirector ? [] : [
    { href: `${workspaceBase}/attendance`, label: "Presensi", exact: false },
    { href: `${workspaceBase}/expenses`, label: "Pengeluaran", exact: false },
  ];

  return (
    <ProjectWorkspaceContext.Provider value={project}>
      <div className="mx-auto grid max-w-[1150px] content-start gap-6">
        <nav aria-label="Breadcrumb" className="text-xs text-mute print:hidden">
          <Link href="/dashboard/projects" className="hover:underline">
            Proyek
          </Link>
          <span className="mx-2">/</span>
          <span className="font-semibold text-ink">{project.name}</span>
        </nav>

        {!isDailyReportDetail && <header className="rounded-[14px] border border-line bg-card p-5 shadow-xs md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-semibold text-ink md:text-3xl">
                  {project.name}
                </h1>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold ${badgeClass}`}
                >
                  {PROJECT_STATUS_LABEL[project.status]}
                </span>
              </div>
              {project.description && (
                <p className="mt-1 text-sm text-mute">
                  {project.description}
                </p>
              )}
            </div>

            {isDirector && project.status === "ACTIVE" && (
              <button
                type="button"
                onClick={() => {
                  setTransitionError("");
                  setConfirmAction("START_RETENTION");
                }}
                className="cursor-pointer rounded-[10px] bg-brand px-4 py-2 text-xs font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark"
              >
                Mulai Masa Retensi
              </button>
            )}

            {isDirector && project.status === "RETENTION" && (
              <button
                type="button"
                onClick={() => {
                  setTransitionError("");
                  setConfirmAction("COMPLETE");
                }}
                className="cursor-pointer rounded-lg bg-gbtn px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-gbtn-hover"
              >
                Selesaikan Proyek
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-4 text-xs text-mute">
            <span>
              Supervisor:{" "}
              <strong className="text-ink">{project.supervisor.name}</strong> (
              {project.supervisor.email})
            </span>
            <span>
              Target Periode:{" "}
              <strong className="text-ink">
                {formatDateId(project.startDate)} sampai{" "}
                {formatDateId(project.endDate)}
              </strong>
            </span>
            {project.status === "RETENTION" &&
              project.retentionStartedAt &&
              project.retentionEndsAt && (
                <>
                  <span>
                    Masa Retensi:{" "}
                    <strong className="text-ink">
                      {formatDateId(project.retentionStartedAt)} sampai{" "}
                      {formatDateId(project.retentionEndsAt)}
                    </strong>
                  </span>
                  <span className="rounded-full border border-brand/40 bg-osoft px-2.5 py-0.5 font-semibold text-ink">
                    Retensi: {remainingDaysLabel(project.retentionEndsAt)}
                  </span>
                </>
              )}
            {project.status === "COMPLETED" && project.completedAt && (
              <span>
                Selesai pada:{" "}
                <strong className="text-ink">
                  {formatDateId(project.completedAt)}
                </strong>
              </span>
            )}
          </div>

          {project.status === "COMPLETED" && (
            <div className="mt-4 rounded-lg border border-line bg-surface px-4 py-2.5 text-xs text-mute">
              Proyek berstatus <strong className="text-ink">{PROJECT_STATUS_LABEL.COMPLETED}</strong>.
              Seluruh data historis bersifat read-only; aktivitas presensi dan
              pengeluaran baru tidak lagi diizinkan.
            </div>
          )}

          {tabs.length > 0 && (
            <nav
              aria-label="Navigasi Proyek"
              className="mt-4 flex gap-2 overflow-x-auto border-t border-line pt-4 print:hidden"
            >
              {tabs.map((tab) => {
                const active = tab.exact
                  ? pathname === tab.href
                  : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
                const isAttendance = tab.href.endsWith("/attendance");
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                      active
                        ? "bg-gbtn text-white shadow-xs"
                        : "bg-surface text-mute hover:bg-gsoft hover:text-ink"
                    }`}
                  >
                    {isAttendance ? (
                      <IconCalendar className="h-3.5 w-3.5" />
                    ) : (
                      <IconReceipt className="h-3.5 w-3.5" />
                    )}
                    <span>{tab.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}
        </header>}

        {children}
      </div>

      {/* Confirmation Dialog for Lifecycle Transition (DIRECTOR only) */}
      {confirmAction && (
        <Dialog
          labelledBy="project-transition-title"
          closeOnEscape={!transitionBusy}
          onClose={() => setConfirmAction(null)}
        >
          <div className="w-full max-w-md rounded-[14px] border border-line bg-card p-6 shadow-xl">
            <h2 id="project-transition-title" className="font-display text-xl font-semibold text-ink">
              {confirmAction === "START_RETENTION"
                ? "Konfirmasi Mulai Masa Retensi?"
                : "Konfirmasi Penyelesaian Proyek?"}
            </h2>
            <p className="mt-2 text-sm text-mute">
              {confirmAction === "START_RETENTION"
                ? `Pekerjaan utama proyek ${project.name} akan dinyatakan selesai dan proyek memasuki masa pemeliharaan selama ${project.warrantyDuration} bulan. Aktivitas pemeliharaan (presensi dan pengeluaran) tetap dapat dicatat.`
                : `Proyek ${project.name} akan ditandai sebagai ${PROJECT_STATUS_LABEL.COMPLETED}. Setelah selesai, presensi dan pengeluaran baru tidak lagi dapat ditambahkan.`}
            </p>

            {transitionError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border-l-4 border-brand bg-osoft p-2.5 text-xs text-ink"
              >
                {transitionError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={transitionBusy}
                onClick={() => setConfirmAction(null)}
                className="cursor-pointer rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={transitionBusy}
                onClick={handleConfirmTransition}
                className="cursor-pointer rounded-lg bg-gbtn px-4 py-2 text-sm font-semibold text-white transition hover:bg-gbtn-hover disabled:cursor-not-allowed disabled:opacity-60"
              >
                {transitionBusy ? "Memproses..." : "Ya, Konfirmasi"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </ProjectWorkspaceContext.Provider>
  );
}
