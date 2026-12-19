"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/features/auth/user-context";
import {
  getDashboardSummary,
  getProjects,
  type DashboardSummary,
  type Project,
} from "@/features/dashboard/api";
import { idr } from "@/lib/api";
import { formatDateId, remainingDaysLabel } from "@/lib/dates";
import {
  IconBriefcase,
  IconFolder,
  IconReceipt,
  IconTrendingUp,
  IconWallet,
} from "@/components/Icons";

export default function GlobalDashboardPage() {
  const { user } = useAuth();
  const isDirector = user?.role === "DIRECTOR";

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      if (isDirector) {
        const [summaryData, projectList] = await Promise.all([
          getDashboardSummary(controller.signal),
          getProjects(),
        ]);
        if (controller.signal.aborted) return;
        setSummary(summaryData);
        setProjects(projectList);
      } else {
        const projectList = await getProjects();
        if (controller.signal.aborted) return;
        setProjects(projectList);
      }
    };

    load()
      .then(() => {
        if (!controller.signal.aborted) setError("");
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setSummary(null);
        setProjects([]);
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat ringkasan perusahaan",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [isDirector]);

  return (
    <div className="mx-auto grid max-w-[1150px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            {isDirector ? "Ringkasan Perusahaan" : "Dashboard Supervisor"}
          </h1>
          <p className="mt-1 text-sm text-mute">
            {isDirector
              ? "Ringkasan agregasi proyek dan pemakaian modal perusahaan."
              : "Ringkasan proyek yang ditugaskan kepada Anda."}
          </p>
        </div>

        {!isDirector && <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-sm font-semibold text-ink shadow-xs transition hover:bg-gsoft"
        >
          <IconFolder className="h-4 w-4 text-g1" />
          <span>Lihat Proyek Saya</span>
        </Link>}
      </header>

      {error && (
        <div
          role="alert"
          className="rounded-lg border-l-4 border-brand bg-osoft p-4 text-sm text-ink"
        >
          {error}
        </div>
      )}

      {/* Director Authoritative Summary Cards (hidden on API error) */}
      {isDirector && loading && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-[14px] border border-line bg-card shadow-xs"
            />
          ))}
        </section>
      )}

      {isDirector && !loading && !error && summary && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[14px] border border-line border-t-2 border-t-g1 bg-card p-5 shadow-xs transition hover:border-g1/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Proyek
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gsoft text-g1">
                <IconFolder className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-g1">
              {summary.totalProjects}
            </p>
          </div>

          <div className="rounded-[14px] border border-line border-t-2 border-t-g3 bg-card p-5 shadow-xs transition hover:border-g1/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Nilai Kontrak
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gsoft text-g1">
                <IconBriefcase className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
              {idr(summary.totalContractValue)}
            </p>
          </div>

          <div className="rounded-[14px] border border-line border-t-2 border-t-brand bg-card p-5 shadow-xs transition hover:border-brand/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Modal Awal
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-osoft text-brand-dark dark:text-brand">
                <IconWallet className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
              {idr(summary.totalInitialCapital)}
            </p>
          </div>

          <div className="rounded-[14px] border border-line border-t-2 border-t-brand bg-card p-5 shadow-xs transition hover:border-brand/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Total Pengeluaran Aktual
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-osoft text-brand-dark dark:text-brand">
                <IconTrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
              {idr(summary.totalActualExpenses)}
            </p>
          </div>

        </section>
      )}


      {/* Project Directory */}
      {!error && (
        <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-ink">
              <IconReceipt className="h-5 w-5 text-g1" />
              <span>{isDirector ? "Daftar Proyek Perusahaan" : "Proyek Aktif Anda"}</span>
            </h2>
            {!loading && (
              <span className="rounded-full border border-line bg-surface px-2.5 py-0.5 text-xs font-medium text-mute tabular-nums">
                {projects.length} proyek
              </span>
            )}
          </div>

          {loading && (
            <p className="py-10 text-center text-sm text-mute">
              Memuat daftar proyek...
            </p>
          )}

          {!loading && projects.length === 0 && (
            <div className="grid justify-items-center gap-3 py-12 text-center">
              <h3 className="font-display text-xl font-semibold text-ink">
                Belum ada proyek tersedia
              </h3>
              <p className="max-w-md text-sm text-mute">
                {isDirector
                  ? "Buat proyek pertama melalui halaman Proyek untuk mulai memantau progres."
                  : "Belum ada proyek yang ditugaskan kepada akun Anda."}
              </p>
              {isDirector && (
                <Link
                  href="/dashboard/projects"
                  className="mt-1 rounded-[10px] bg-brand px-5 py-2.5 text-sm font-semibold text-action-ink hover:bg-brand-dark"
                >
                  Buka Proyek
                </Link>
              )}
            </div>
          )}

          {!loading && projects.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {projects.map((project) => (
                <div
                  key={project.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface/60 p-4 transition hover:border-g1/40 hover:bg-surface"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/dashboard/projects/${project.id}`}
                        className="min-w-0 break-words font-display text-lg font-semibold text-g1 hover:underline"
                      >
                        {project.name}
                      </Link>
                      <span className="shrink-0 rounded-full border border-g1/25 bg-gsoft px-2.5 py-0.5 text-xs font-semibold text-g1">
                        {remainingDaysLabel(project.endDate)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-mute">
                      Supervisor: {project.supervisor.name} ·{" "}
                      {formatDateId(project.startDate)} sampai{" "}
                      {formatDateId(project.endDate)}
                    </p>
                  </div>

                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
