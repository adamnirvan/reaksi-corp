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
          <div className="rounded-[14px] border border-line bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Contract Value
            </p>
            <p className="mt-2 font-display text-2xl font-semibold text-ink">
              {idr(Number(project.contractValue))}
            </p>
            <p className="mt-1 text-xs text-mute">
              Retensi {project.retentionRate}% · Garansi{" "}
              {project.warrantyDuration} bln
            </p>
          </div>

          <div className="rounded-[14px] border border-line bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Initial Capital (Acuan)
            </p>
            <p className="mt-2 font-display text-2xl font-semibold text-ink">
              {idr(initialCap)}
            </p>
            <p className="mt-1 text-xs text-mute">Batas anggaran modal proyek</p>
          </div>

          <div className="rounded-[14px] border border-line bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Actual Expenses & Wages
            </p>
            <p className="mt-2 font-display text-2xl font-semibold text-ink">
              {loading || !trend ? "..." : idr(actualSpent)}
            </p>
            {trend && (
              <p className="mt-1 text-xs text-mute">
                Upah: {idr(trend.capital.totalWagesAllTime)} · Pengeluaran:{" "}
                {idr(trend.capital.totalExpensesAllTime)}
              </p>
            )}
          </div>

          <div className="rounded-[14px] border border-line bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-mute">
              Sisa Anggaran Modal
            </p>
            <p
              className={`mt-2 font-display text-2xl font-semibold ${
                isOverBudget ? "text-brand-dark" : "text-g2"
              }`}
            >
              {loading || !trend ? "..." : idr(remainingBudget)}
            </p>
            {trend && (
              <p className="mt-1 text-xs font-medium text-mute">
                {isOverBudget ? "Melebihi modal awal" : "Dalam batas anggaran"}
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
        <div className="rounded-[14px] border border-line bg-white p-10 text-center text-sm text-mute">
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
        <div className="rounded-[14px] border border-line bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">
              Presensi Terbaru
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
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-ink">
                      {item.worker?.name ?? item.workerId}
                    </p>
                    <p className="text-xs text-mute">
                      {formatDateId(item.date)} · {item.jobTitle ?? "-"}
                    </p>
                  </div>
                  <span className="rounded-full bg-gsoft px-2.5 py-0.5 text-xs font-semibold text-g1">
                    {item.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-[14px] border border-line bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-ink">
              Pengeluaran Terbaru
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
                  className="flex items-center justify-between py-2.5"
                >
                  <div>
                    <p className="font-medium text-ink">{item.description}</p>
                    <p className="text-xs text-mute">
                      {formatDateId(item.date)} · {item.category}
                    </p>
                  </div>
                  <span className="font-semibold text-ink">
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
