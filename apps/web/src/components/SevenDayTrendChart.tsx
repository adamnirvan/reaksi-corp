"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type {
  DailyTrendDay,
  SevenDayInsightResponse,
} from "@/features/daily-reports/api";
import { idr } from "@/lib/api";
import { formatShortDateId } from "@/lib/dates";

export function SevenDayTrendChart({
  projectId,
  days,
  periodStart,
  periodEnd,
  reportBasePath,
  allowAiInsight = false,
  onGenerateInsight,
  insightLoading = false,
  insightError = "",
  insight = null,
}: {
  projectId: string;
  days: DailyTrendDay[];
  periodStart: string;
  periodEnd: string;
  reportBasePath?: string;
  allowAiInsight?: boolean;
  onGenerateInsight?: () => void;
  insightLoading?: boolean;
  insightError?: string;
  insight?: SevenDayInsightResponse | null;
}) {
  const router = useRouter();
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);

  const maxVal = Math.max(1, ...days.map((d) => d.totalSpending));
  const hoveredDay = days.find((d) => d.date === hoveredDate) ?? null;

  return (
    <section className="rounded-[14px] border border-line bg-card p-5 shadow-xs md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">
            Tren Pengeluaran 7 Hari
          </h2>
          <p className="mt-0.5 text-sm text-mute">
            {formatShortDateId(periodStart)} sampai {formatShortDateId(periodEnd)}{" "}
            · Klik batang untuk melihat detail laporan harian
          </p>
        </div>

        {allowAiInsight && onGenerateInsight && (
          <button
            type="button"
            onClick={onGenerateInsight}
            disabled={insightLoading}
            className="cursor-pointer rounded-[10px] bg-brand px-3.5 py-2 text-xs font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {insightLoading ? "Menganalisis..." : "Buat insight 7 hari"}
          </button>
        )}
      </div>

      {/* Tooltip / hover summary strip */}
      <div className="mt-4 min-h-[44px] rounded-lg border border-line bg-surface px-4 py-2.5 text-sm">
        {hoveredDay ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-semibold text-g1">
              {formatShortDateId(hoveredDay.date)} ({hoveredDay.date})
            </span>
            <div className="flex flex-wrap gap-4 text-xs text-ink tabular-nums">
              <span>
                Upah: <strong>{idr(hoveredDay.totalWages)}</strong>
              </span>
              <span>
                Pengeluaran: <strong>{idr(hoveredDay.totalExpenses)}</strong>
              </span>
              <span>
                Total: <strong>{idr(hoveredDay.totalSpending)}</strong>
              </span>
            </div>
          </div>
        ) : (
          <span className="text-xs text-mute">
            Arahkan kursor ke salah satu batang untuk melihat tanggal dan
            ringkasan pengeluaran, lalu klik untuk membuka detail laporan.
          </span>
        )}
      </div>

      {/* Individual separated vertical bar chart */}
      <div className="mt-6 grid h-64 grid-cols-7 items-end gap-3 border-b border-line pt-6 pb-2 sm:gap-5">
        {days.map((day) => {
          const val = day.totalSpending;
          const heightPct =
            val > 0 ? Math.max(10, Math.round((val / maxVal) * 100)) : 4;
          const isHovered = hoveredDate === day.date;

          return (
            <button
              key={day.date}
              type="button"
              onMouseEnter={() => setHoveredDate(day.date)}
              onMouseLeave={() => setHoveredDate(null)}
              onFocus={() => setHoveredDate(day.date)}
              onClick={() =>
                router.push(
                  `${reportBasePath ?? `/dashboard/projects/${projectId}/reports`}/${day.date}`,
                )
              }
              className="group relative flex h-full cursor-pointer flex-col items-center justify-end gap-2 focus:outline-none"
              aria-label={`Laporan ${day.date}`}
            >
              <span className="text-[11px] font-medium text-mute opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100 tabular-nums">
                {val > 0 ? idr(val) : "Rp 0"}
              </span>

              <div className="flex h-44 w-full items-end justify-center">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-7 rounded-t-lg transition-all duration-200 sm:w-10 ${
                    val === 0
                      ? "bg-line/70 group-hover:bg-line"
                      : isHovered
                        ? "bg-brand shadow-md"
                        : "bg-g2 group-hover:bg-brand"
                  }`}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* X-axis dates */}
      <div className="mt-2 grid grid-cols-7 gap-3 text-center text-xs text-mute sm:gap-5">
        {days.map((day) => (
          <span key={day.date} className="truncate font-medium">
            {formatShortDateId(day.date)}
          </span>
        ))}
      </div>

      {/* AI 7-Day Insight panel */}
      {insightError && (
        <div
          role="alert"
          className="mt-5 rounded-lg border-l-4 border-brand bg-osoft p-3.5 text-sm text-ink"
        >
          {insightError}
        </div>
      )}

      {insight && (
        <div className="mt-5 rounded-lg border border-g1/25 bg-gsoft/60 p-4 md:p-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-g1">
              Ringkasan insight 7 hari
            </h3>
            <span className="rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-semibold text-g1">
              {insight.source === "LLM"
                ? insight.model
                  ? `AI (${insight.model})`
                  : "Dibuat dengan AI"
                : "Ringkasan Sistem"}
            </span>
          </div>
          <div className="space-y-3 whitespace-pre-line text-sm leading-relaxed text-ink">
            {insight.text}
          </div>
        </div>
      )}
    </section>
  );
}
