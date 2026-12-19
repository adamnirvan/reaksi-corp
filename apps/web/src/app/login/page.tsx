"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { login, me } from "@/features/auth/api";
import { subscribeAuth, token } from "@/lib/api";
import { ThemeToggle } from "@/components/ThemeToggle";

const field =
  "rounded-[10px] border border-line bg-card px-3 py-[11px] font-normal text-ink shadow-xs transition focus:border-g3 disabled:cursor-not-allowed disabled:bg-surface disabled:text-mute";

type TokenSnapshot = "server" | "present" | "absent";

function getClientTokenSnapshot(): TokenSnapshot {
  return token.get() ? "present" : "absent";
}

function getServerTokenSnapshot(): TokenSnapshot {
  return "server";
}

export default function LoginPage() {
  const router = useRouter();
  const tokenState = useSyncExternalStore(
    subscribeAuth,
    getClientTokenSnapshot,
    getServerTokenSnapshot,
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  useEffect(() => {
    if (tokenState !== "present" || busy) return;
    let active = true;

    me()
      .then(() => {
        if (active) router.replace("/dashboard");
      })
      .catch(() => {
        if (active) token.clear();
      });

    return () => {
      active = false;
    };
  }, [tokenState, busy, router]);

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

  const showSessionCheck = tokenState === "present";

  return (
    <main className="grid min-h-screen md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-center gap-6 bg-sidebar p-8 text-white md:p-14">
        <div
          className="w-40 rounded-[14px] p-3 shadow-sm"
          style={{ backgroundColor: "#fff" }}
        >
          <Image
            src="/logo.png"
            alt="Reaksi Corp"
            width={5669}
            height={5669}
            priority
            className="block w-full"
          />
        </div>
        <h1 className="max-w-[15ch] font-display text-4xl leading-[1.1] font-semibold md:text-5xl">
          Proyek, pekerja, dan kas dalam satu layar.
        </h1>
        <p className="max-w-[44ch] text-[#cfe6d8]">
          Catat kehadiran, pengeluaran, dan operasional proyek di lapangan,
          lalu pantau performa keuangannya dari mana saja.
        </p>
      </section>

      <section className="relative grid place-items-center bg-surface p-8">
        <div className="absolute top-5 right-5 md:top-6 md:right-6">
          <ThemeToggle variant="surface" />
        </div>

        {showSessionCheck ? (
          <div className="grid w-full max-w-[380px] gap-3 rounded-[14px] border border-line bg-card p-6 text-center shadow-xs">
            <p className="font-display text-xl font-semibold text-ink">
              Memeriksa sesi...
            </p>
            <p className="text-sm text-mute">
              Mengarahkan ke dashboard jika sesi masih aktif.
            </p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid w-full max-w-[380px] gap-4 rounded-[14px] border border-line bg-card p-6 shadow-xs md:p-7">
            <div>
              <h2 className="font-display text-3xl font-semibold text-ink">Masuk</h2>
              <p className="mt-1 text-sm text-mute">Untuk Director dan Supervisor.</p>
            </div>
            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Email
              <input
                className={field}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={busy}
                autoComplete="username"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-ink">
              Kata sandi
              <input
                className={field}
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={busy}
                autoComplete="current-password"
              />
            </label>
            {error && (
              <div
                role="alert"
                className="rounded-md border-l-4 border-brand bg-osoft px-3 py-2.5 text-sm text-ink"
              >
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="cursor-pointer rounded-[10px] bg-brand px-4 py-3 font-semibold text-action-ink shadow-xs transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? "Memproses..." : "Masuk"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
