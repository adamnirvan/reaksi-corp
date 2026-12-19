"use client";

import { useEffect, useState } from "react";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import { useAuth } from "@/features/auth/user-context";
import {
  generateSevenDayInsight,
  getDailyReportTrend,
  type DailyReportTrendResponse,
  type SevenDayInsightResponse,
} from "@/features/daily-reports/api";
import {
  getAttendances,
  getExpenses,
  type AttendanceRecordItem,
  type ExpenseRecordItem,
} from "@/features/operations/api";
import { SevenDayTrendChart } from "@/components/SevenDayTrendChart";
import { ProjectForecastPanel } from "@/components/ProjectForecastPanel";
import { idr } from "@/lib/api";
import { formatDateId } from "@/lib/dates";
import {
  ATTENDANCE_STATUS_CLASSES,
  ATTENDANCE_STATUS_LABEL,
  EXPENSE_CATEGORY_LABEL,
} from "@/lib/labels";
import {
  IconBriefcase,
  IconCalendar,
  IconReceipt,
  IconTrendingUp,
  IconWallet,
} from "@/components/Icons";

export default function ProjectOverviewPage() {
  const project = useProjectWorkspace();
  const { user } = useAuth();
  const isDirector = user?.role === "DIRECTOR";

  useEffect(() => {
    if (user?.role === "SUPERVISOR") {
      window.location.replace(`/dashboard/projects/${project.id}/attendance`);
    }
  }, [user, project.id]);

  const [trend, setTrend] = useState<DailyReportTrendResponse | null>(null);
  const [recentAttendances, setRecentAttendances] = useState<
    AttendanceRecordItem[]
  >([]);
  const [recentExpenses, setRecentExpenses] = useState<ExpenseRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [insight, setInsight] = useState<SevenDayInsightResponse | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      getDailyReportTrend(project.id),
      getAttendances(project.id),
      getExpenses(project.id),
    ])
      .then(([trendData, attList, expList]) => {
        if (!active) return;
        setTrend(trendData);
        setRecentAttendances(attList.slice(0, 5));
        setRecentExpenses(expList.slice(0, 5));
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat ringkasan proyek",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [project.id]);

  async function handleGenerateInsight() {
    if (!trend || project.status !== "ACTIVE") return;
    setInsightLoading(true);
    setInsightError("");
    try {
      const result = await generateSevenDayInsight(
        trend.projectId,
        trend.period.startDate,
        trend.period.endDate,
      );
      setInsight(result);
    } catch (err: unknown) {
      setInsightError(
        err instanceof Error
          ? err.message
          : "Gagal menghasilkan laporan 7 hari",
      );
    } finally {
      setInsightLoading(false);
    }
  }

  const initialCap =
    trend?.capital.initialCapital ?? Number(project.initialCapital);
  const actualSpent = trend?.capital.totalSpentAllTime ?? 0;
  const remainingBudget = trend?.capital.remainingCapital ?? initialCap;
  const isOverBudget = trend ? actualSpent > initialCap : false;

  return (
    <div className="grid gap-6">
      {error && (
        <div
          role="alert"
          className="rounded-lg border-l-4 border-brand bg-osoft p-4 text-sm text-ink"
        >
          {error}
        </div>
      )}

      {/* Financial Overview (Director sees full contract + capital; Supervisor sees operational scope) */}
      {isDirector && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[14px] border border-line border-t-2 border-t-g1 bg-card p-5 shadow-xs transition hover:border-g1/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Nilai Kontrak
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gsoft text-g1">
                <IconBriefcase className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
              {idr(Number(project.contractValue))}
            </p>
            <p className="mt-1 text-xs text-mute tabular-nums">
              Retensi {project.retentionRate}% · Garansi{" "}
              {project.warrantyDuration} bln
            </p>
          </div>

          <div className="rounded-[14px] border border-line border-t-2 border-t-g3 bg-card p-5 shadow-xs transition hover:border-g1/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Modal Awal (Acuan)
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gsoft text-g1">
                <IconWallet className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
              {idr(initialCap)}
            </p>
            <p className="mt-1 text-xs text-mute">Batas anggaran modal proyek</p>
          </div>

          <div className="rounded-[14px] border border-line border-t-2 border-t-brand bg-card p-5 shadow-xs transition hover:border-brand/40">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Pengeluaran & Upah Aktual
              </p>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-osoft text-brand-dark dark:text-brand">
                <IconTrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums text-ink">
              {loading || !trend ? "..." : idr(actualSpent)}
            </p>
            {trend && (
              <p className="mt-1 text-xs text-mute tabular-nums">
                Upah: {idr(trend.capital.totalWagesAllTime)} · Pengeluaran:{" "}
                {idr(trend.capital.totalExpensesAllTime)}
              </p>
            )}
          </div>

          <div className={`rounded-[14px] border border-line border-t-2 bg-card p-5 shadow-xs transition ${isOverBudget ? "border-t-brand hover:border-brand/40" : "border-t-g1 hover:border-g1/40"}`}>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mute">
                Sisa Anggaran Modal
              </p>
              <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isOverBudget ? "bg-osoft text-brand-dark dark:text-brand" : "bg-gsoft text-g1"}`}>
                <IconReceipt className="h-4 w-4" />
              </span>
            </div>
            <p
              className={`mt-3 font-display text-2xl font-semibold tracking-tight tabular-nums ${
                isOverBudget ? "text-brand-dark dark:text-brand" : "text-g1"
              }`}
            >
              {loading || !trend ? "..." : idr(remainingBudget)}
            </p>
            {trend && (
              <p className="mt-1 text-xs font-medium">
                {isOverBudget ? (
                  <span className="inline-block rounded-full border border-brand/35 bg-osoft px-2 py-0.5 font-semibold text-brand-dark dark:text-brand">
                    Melebihi modal awal
                  </span>
                ) : (
                  <span className="text-mute">Dalam batas anggaran</span>
                )}
              </p>
            )}
          </div>
        </section>
      )}

      {isDirector && (
        <ProjectForecastPanel key={project.id} projectId={project.id} />
      )}

      {/* 7-Day Expense Trend & AI Report */}
      {loading && (
        <div className="rounded-[14px] border border-line bg-card p-10 text-center text-sm text-mute shadow-xs">
          Memuat grafik tren pengeluaran 7 hari...
        </div>
      )}

      {!loading && trend && (
        <SevenDayTrendChart
          projectId={trend.projectId}
          days={trend.days}
          periodStart={trend.period.startDate}
          periodEnd={trend.period.endDate}
          reportBasePath={`/dashboard/projects/${project.id}/reports`}
          allowAiInsight={project.status === "ACTIVE"}
          onGenerateInsight={handleGenerateInsight}
          insightLoading={insightLoading}
          insightError={insightError}
          insight={insight}
        />
      )}

      {/* Recent Activity */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <IconCalendar className="h-4 w-4 text-g1" />
              <span>Presensi Terbaru</span>
            </h2>
          </div>
          {recentAttendances.length === 0 ? (
            <p className="py-6 text-center text-sm text-mute">
              Belum ada catatan kehadiran pada proyek ini.
            </p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {recentAttendances.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {item.worker?.name ?? item.workerId}
                    </p>
                    <p className="truncate text-xs text-mute">
                      {formatDateId(item.date)} · {item.jobTitle ?? "-"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_CLASSES[item.status]}`}
                  >
                    {ATTENDANCE_STATUS_LABEL[item.status]}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[14px] border border-line bg-card p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink">
              <IconReceipt className="h-4 w-4 text-g1" />
              <span>Pengeluaran Terbaru</span>
            </h2>
          </div>
          {recentExpenses.length === 0 ? (
            <p className="py-6 text-center text-sm text-mute">
              Belum ada catatan pengeluaran pada proyek ini.
            </p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {recentExpenses.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {item.description}
                    </p>
                    <p className="text-xs text-mute">
                      {formatDateId(item.date)} ·{" "}
                      {EXPENSE_CATEGORY_LABEL[item.category]}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold text-ink tabular-nums">
                    {idr(Number(item.amount))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
