"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { login, me } from "@/features/auth/api";
import { token } from "@/lib/api";

const field =
  "rounded-[10px] border border-line bg-white px-3 py-[11px] font-normal focus:border-g3";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token.get()) return;
    me()
      .then(() => {
        router.replace("/dashboard");
      })
      .catch(() => {
        token.clear();
      });
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      router.replace("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal masuk");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-center gap-6 bg-g1 p-8 text-white md:p-14">
        <div className="w-40 rounded-[14px] p-3" style={{ backgroundColor: "#fff" }}>
          <Image
            src="/logo.png"
            alt="Reaksi Corp"
            width={5669}
            height={5669}
            className="block w-full"
          />
        </div>
        <h1 className="max-w-[15ch] font-display text-4xl leading-[1.1] font-semibold md:text-5xl">
          Proyek, pekerja, dan kas dalam satu layar.
        </h1>
        <p className="max-w-[44ch] opacity-85">
          Catat kehadiran, pengeluaran, dan operasional proyek di lapangan,
          lalu pantau performa keuangannya dari mana saja.
        </p>
      </section>

      <section className="grid place-items-center p-8">
        <form onSubmit={onSubmit} className="grid w-full max-w-[380px] gap-4">
          <div>
            <h2 className="font-display text-3xl font-semibold">Masuk</h2>
            <p className="text-mute">Untuk Director dan Supervisor.</p>
          </div>
          <label className="grid gap-1.5 text-sm font-semibold">
            Email
            <input
              className={field}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
            />
          </label>
          <label className="grid gap-1.5 text-sm font-semibold">
            Kata sandi
            <input
              className={field}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </label>
          {error && (
            <div
              role="alert"
              className="rounded-md border-l-4 border-brand bg-osoft px-3 py-2.5 text-sm"
            >
              {error}
            </div>
          )}
          <button
            disabled={busy}
            className="cursor-pointer rounded-[10px] bg-brand px-4 py-3 font-semibold text-action-ink hover:bg-brand-dark disabled:opacity-60"
          >
            {busy ? "Memproses…" : "Masuk"}
          </button>
        </form>
      </section>
    </main>
  );
}
