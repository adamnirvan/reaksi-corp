"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useProjectWorkspace } from "@/components/ProjectWorkspaceShell";
import {
  generateSevenDayInsight,
  getDailyReportTrend,
  type DailyReportTrendResponse,
  type SevenDayInsightResponse,
} from "@/features/daily-reports/api";
import { SevenDayTrendChart } from "@/components/SevenDayTrendChart";
import { todayIso } from "@/lib/dates";

export default function ProjectReportsPage() {
  const project = useProjectWorkspace();
  const router = useRouter();

  const [selectedDate, setSelectedDate] = useState(todayIso());
  const [trend, setTrend] = useState<DailyReportTrendResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [insight, setInsight] = useState<SevenDayInsightResponse | null>(null);
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState("");

  useEffect(() => {
    let active = true;
    getDailyReportTrend(project.id)
      .then((data) => {
        if (active) setTrend(data);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat ringkasan laporan",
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

  return (
    <div className="grid gap-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-line bg-card p-5 shadow-xs">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink">
            Buka Laporan Tanggal Tertentu
          </h2>
          <p className="text-xs text-mute">
            Pilih tanggal atau klik batang pada grafik 7 hari di bawah.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded-[10px] border border-line bg-card px-3 py-2 text-sm text-ink shadow-xs transition focus:border-g3"
          />
          <button
            type="button"
            onClick={() =>
              router.push(
                `/dashboard/projects/${project.id}/reports/${selectedDate}`,
              )
            }
            className="cursor-pointer rounded-lg bg-gbtn px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-gbtn-hover"
          >
            Lihat Detail
          </button>
        </div>
      </section>

      {loading && (
        <div className="rounded-[14px] border border-line bg-card p-10 text-center text-sm text-mute shadow-xs">
          Memuat tren laporan 7 hari...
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
    </div>
  );
}
