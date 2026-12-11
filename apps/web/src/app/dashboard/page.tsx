"use client";
import { useEffect, useState } from "react";
import { idr } from "@/lib/api";
import { useUser } from "@/features/auth/user-context";
import { getProjects, getWorkers, getCashflow } from "@/features/dashboard/api";

const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/_/g, " ").toLowerCase().replace(/^./, c => c.toUpperCase());
const money = /(amount|cost|cash|balance|burn|budget|income|expense|total|retention|payroll|value|modal|paid|remaining)/i;
const out = /(expense|cost|burn|payroll|spent|pengeluaran)/i;

export default function Dashboard() {
  const user = useUser();
  const [projects, setProjects] = useState<any[]>([]);
  const [workers, setWorkers] = useState<any[]>([]);
  const [pid, setPid] = useState("");
  const [cash, setCash] = useState<Record<string, any>>();
  const [error, setError] = useState("");

  useEffect(() => {
    getProjects().then(p => { setProjects(p); if (p[0]) setPid(p[0].id); }).catch(e => setError(e.message));
    getWorkers().then(setWorkers).catch(() => {});
  }, []);

  useEffect(() => {
    if (!pid) return;
    setCash(undefined); setError("");
    getCashflow(pid).then(setCash).catch(e => setError(e.message));
  }, [pid]);

  const stats = Object.entries(cash ?? {}).filter(([, v]) => typeof v === "number");
  const peak = Math.max(1, ...stats.map(([, v]) => Math.abs(v as number)));

  const card = "grid gap-4 rounded-[14px] border border-line bg-white p-5";

  return (
    <div className="grid max-w-[1100px] content-start gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-semibold">Halo, {user?.name?.split(" ")[0] ?? "selamat datang"}</h1>
          <select value={pid} onChange={e => setPid(e.target.value)} aria-label="Pilih proyek"
            className="rounded-[10px] border border-line bg-white px-3 py-[11px]">
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </header>

        <section className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3.5">
          <div className="grid gap-1 rounded-[14px] bg-g2 p-[18px] text-white">
            <span className="text-sm text-[#cfe6d8]">Proyek aktif</span>
            <b className="font-display text-4xl font-semibold">{projects.length}</b>
          </div>
          <div className="grid gap-1 rounded-[14px] border border-line bg-white p-[18px]">
            <span className="text-sm text-mute">Pekerja terdaftar</span>
            <b className="font-display text-4xl font-semibold">{workers.length}</b>
          </div>
        </section>

        <section className={card}>
          <h2 className="font-display text-xl font-semibold">Arus kas proyek</h2>
          {error && <div className="rounded-md border-l-4 border-brand bg-osoft px-3 py-2.5 text-sm">{error}</div>}
          {!cash && !error && <p className="text-mute">Memuat…</p>}
          {cash && stats.length === 0 && <p className="text-mute">Belum ada data arus kas untuk proyek ini.</p>}
          <div className="grid gap-3">
            {stats.map(([k, v]) => (
              <div key={k} className="grid items-center gap-1 text-[.92rem] md:grid-cols-[170px_1fr_150px] md:gap-3">
                <span>{label(k)}</span>
                <div className="h-2.5 overflow-hidden rounded-full bg-gsoft">
                  <i className={`block h-full rounded-full ${out.test(k) ? "bg-brand" : "bg-g3"}`} style={{ width: `${(Math.abs(v as number) / peak) * 100}%` }} />
                </div>
                <b className="md:text-right">{money.test(k) ? idr(v as number) : String(v)}</b>
              </div>
            ))}
          </div>
        </section>

        <section className={card}>
          <h2 className="font-display text-xl font-semibold">Daftar proyek</h2>
          {projects.length === 0 ? <p className="text-mute">Belum ada proyek. Buat proyek pertama lewat menu Proyek.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead><tr className="text-left text-sm text-mute">
                  {["Nama", "Status", "Nilai"].map(h => <th key={h} className="border-b border-line px-2 py-2.5 font-semibold">{h}</th>)}
                </tr></thead>
                <tbody>{projects.map(p => (
                  <tr key={p.id} onClick={() => setPid(p.id)} className={`cursor-pointer hover:bg-gsoft ${p.id === pid ? "bg-gsoft" : ""}`}>
                    <td className="border-b border-line px-2 py-2.5">{p.name}</td>
                    <td className="border-b border-line px-2 py-2.5">{p.status ?? "-"}</td>
                    <td className="border-b border-line px-2 py-2.5">{typeof (p.budget ?? p.capital ?? p.modal) === "number" ? idr(p.budget ?? p.capital ?? p.modal) : "-"}</td>
                  </tr>))}
                </tbody>
              </table>
            </div>
          )}
        </section>
    </div>
  );
}
