"use client";

import { useEffect, useState } from "react";
import { getProjectForecast, type ForecastResponse } from "@/features/forecast/api";
import { idr } from "@/lib/api";
import { formatDateId } from "@/lib/dates";

type LoadState = "loading" | "ready" | "error";

export function ProjectForecastPanel({ projectId }: { projectId: string }) {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState("");
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    let active = true;
    getProjectForecast(projectId)
      .then((result) => {
        if (!active) return;
        setForecast(result);
        setState("ready");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Forecast gagal dimuat.");
        setState("error");
      });
    return () => {
      active = false;
    };
  }, [projectId, requestKey]);

  return (
    <section
      aria-labelledby="project-forecast-title"
      className="overflow-hidden rounded-[14px] border border-line bg-card shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-surface/50 px-5 py-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-g1">
            Perencanaan biaya
          </p>
          <h2
            id="project-forecast-title"
            className="mt-1 font-display text-lg font-semibold text-ink"
          >
            AI Forecast
          </h2>
        </div>
        {state === "ready" && forecast?.status === "available" && (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
              forecast.alert
                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
                : "border-g1/25 bg-gsoft text-g1"
            }`}
          >
            {forecast.alert ? "Perlu ditinjau" : "Dalam alokasi"}
          </span>
        )}
      </div>

      <div aria-live="polite" className="px-5 py-5 sm:px-6">
        {state === "loading" && (
          <p className="text-sm text-mute">Memeriksa data untuk forecast...</p>
        )}

        {state === "error" && (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p
              role="alert"
              className="text-sm text-red-700 dark:text-red-300"
            >
              {error}
            </p>
            <button
              type="button"
              onClick={() => {
                setError("");
                setState("loading");
                setRequestKey((key) => key + 1);
              }}
              className="cursor-pointer rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium text-ink shadow-xs transition hover:bg-surface/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-g1"
            >
              Coba lagi
            </button>
          </div>
        )}

        {state === "ready" && forecast?.status === "unavailable" && (
          <div className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-6">
            <p className="text-sm leading-6 text-ink">
              {forecast.reason ?? "Forecast belum tersedia untuk proyek ini."}
            </p>
            <span className="w-fit rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
              Belum tersedia
            </span>
          </div>
        )}

        {state === "ready" && forecast?.status === "available" && (
          <>
            <div className="grid gap-5 sm:grid-cols-3">
              <Metric label="Forecast 3 hari" value={idr(forecast.forecast ?? 0)} />
              <Metric label="Alokasi 3 hari" value={idr(forecast.limit ?? 0)} />
              <Metric
                label="Selisih terhadap alokasi"
                value={idr(forecast.difference ?? 0)}
              />
            </div>
            <p className="mt-5 border-t border-line pt-3 text-xs text-mute">
              Data sampai {forecast.cutoff ? formatDateId(forecast.cutoff) : "-"}
              {forecast.version ? ` · Model ${forecast.version}` : ""}. Forecast
              adalah estimasi pengeluaran dan perlu ditinjau bersama catatan proyek.
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium text-mute">{label}</p>
      <p className="mt-1 break-words font-display text-xl font-semibold text-ink tabular-nums">
        {value}
      </p>
    </div>
  );
}
