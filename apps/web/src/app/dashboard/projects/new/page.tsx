"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DirectorGuard } from "@/components/RoleShell";
import {
  createProject,
  getSupervisors,
  type SupervisorOption,
} from "@/features/projects/api";
import { IconArrowLeft } from "@/components/Icons";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-2.5 text-sm font-normal text-ink shadow-xs transition focus:border-g3";

function CreateProjectForm() {
  const router = useRouter();
  const [supervisors, setSupervisors] = useState<SupervisorOption[]>([]);
  const [loadingSupervisors, setLoadingSupervisors] = useState(true);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [contractValue, setContractValue] = useState("");
  const [initialCapital, setInitialCapital] = useState("");
  const [supervisorEmail, setSupervisorEmail] = useState("");

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSupervisors()
      .then((list) => {
        if (!active) return;
        setSupervisors(list);
        if (list.length > 0) {
          setSupervisorEmail(list[0].email);
        }
      })
      .catch(() => {
        // Fallback ke input email manual jika daftar supervisor gagal dimuat
      })
      .finally(() => {
        if (active) setLoadingSupervisors(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (startDate && endDate && startDate > endDate) {
      setError("Tanggal selesai tidak boleh sebelum tanggal mulai.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const created = await createProject({
        name: name.trim(),
        description: description.trim() || undefined,
        startDate,
        endDate,
        contractValue: contractValue.trim(),
        initialCapital: initialCapital.trim(),
        supervisorEmail: supervisorEmail.trim(),
      });
      router.push(`/dashboard/projects/${created.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal membuat proyek");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-[720px] content-start gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Buat Proyek
          </h1>
          <p className="mt-1 text-sm text-mute">
            Tambahkan proyek baru sesuai data kontrak dan supervisor.
          </p>
        </div>
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-4 py-2 text-sm font-semibold text-ink shadow-xs transition hover:bg-surface"
        >
          <IconArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </Link>
      </header>

      <form
        onSubmit={handleSubmit}
        className="grid gap-4 rounded-[14px] border border-line bg-card p-6 shadow-xs"
      >
        <label className="grid gap-1.5 text-sm font-semibold">
          Nama Proyek
          <input
            className={field}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Perawatan Taman Summarecon"
            minLength={3}
            required
          />
        </label>

        <label className="grid gap-1.5 text-sm font-semibold">
          Deskripsi (Opsional)
          <textarea
            className={field}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Perawatan taman dan pohon"
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-semibold">
            Tanggal Mulai
            <input
              type="date"
              className={field}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Tanggal Selesai
            <input
              type="date"
              className={field}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-semibold">
            Nilai Kontrak (Rp)
            <input
              type="text"
              inputMode="numeric"
              pattern="^\d+(\.\d{1,2})?$"
              className={`${field} tabular-nums`}
              value={contractValue}
              onChange={(e) => setContractValue(e.target.value)}
              placeholder="200000000"
              required
            />
          </label>

          <label className="grid gap-1.5 text-sm font-semibold">
            Modal Awal Acuan (Rp)
            <input
              type="text"
              inputMode="numeric"
              pattern="^\d+(\.\d{1,2})?$"
              className={`${field} tabular-nums`}
              value={initialCapital}
              onChange={(e) => setInitialCapital(e.target.value)}
              placeholder="150000000"
              required
            />
          </label>
        </div>

        <label className="grid gap-1.5 text-sm font-semibold">
          Supervisor
          {!loadingSupervisors && supervisors.length > 0 ? (
            <select
              className={field}
              value={supervisorEmail}
              onChange={(e) => setSupervisorEmail(e.target.value)}
              required
            >
              {supervisors.map((sup) => (
                <option key={sup.id} value={sup.email}>
                  {sup.name} ({sup.email})
                </option>
              ))}
            </select>
          ) : (
            <input
              type="email"
              className={field}
              value={supervisorEmail}
              onChange={(e) => setSupervisorEmail(e.target.value)}
              placeholder="supervisor@reaksi-corp.com"
              required
            />
          )}
        </label>

        {error && (
          <div
            role="alert"
            className="rounded-lg border-l-4 border-brand bg-osoft p-3 text-sm"
          >
            {error}
          </div>
        )}

        <div className="mt-2 flex justify-end gap-3">
          <Link
            href="/dashboard/projects"
            className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-ink hover:bg-surface"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={busy}
            className="cursor-pointer rounded-[10px] bg-brand px-5 py-2.5 text-sm font-semibold text-action-ink hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Menyimpan..." : "Simpan Proyek"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function NewProjectPage() {
  return (
    <DirectorGuard>
      <CreateProjectForm />
    </DirectorGuard>
  );
}
