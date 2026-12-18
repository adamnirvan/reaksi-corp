"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import { login } from "@/features/auth/api";
import { token } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().email("Masukkan alamat email yang valid"),
  password: z.string().min(8, "Kata sandi minimal 8 karakter"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState("");

  useEffect(() => {
    if (token.get()) router.replace("/dashboard");
  }, [router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginFormValues) {
    setServerError("");
    try {
      await login(values.email, values.password);
      router.replace("/dashboard");
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Gagal masuk");
    }
  }

  return (
    <main className="grid min-h-screen bg-background md:grid-cols-[1.1fr_1fr]">
      <section className="flex flex-col justify-center gap-6 bg-primary p-8 text-primary-foreground md:p-14">
        <div className="flex items-center gap-4">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow-xl">
            <img
              src="/logo.png"
              alt="Logo Reaksi Corp"
              className="size-full object-contain"
            />
          </div>
          <div className="grid leading-tight">
            <span className="font-display text-2xl font-semibold tracking-tight md:text-3xl">
              Reaksi Corp
            </span>
            <span className="text-sm text-primary-foreground/80">
              Sistem Proyek &amp; Arus Kas
            </span>
          </div>
        </div>
        <h1 className="max-w-[15ch] font-display text-4xl leading-[1.1] font-semibold md:text-5xl">
          Proyek, pekerja, dan kas dalam satu layar.
        </h1>
        <p className="max-w-[44ch] opacity-90">
          Catat kehadiran, pengeluaran, dan pembayaran proyek di lapangan, lalu pantau arus kasnya dari mana saja.
        </p>
      </section>

      <section className="relative grid place-items-center p-6 md:p-10">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="grid w-full max-w-[380px] gap-4">
          <div className="grid gap-1">
            <h2 className="font-display text-3xl font-semibold">Masuk</h2>
            <p className="text-sm text-muted-foreground">
              Untuk Director dan Supervisor.
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="username"
              placeholder="nama@reaksi-corp.com"
              aria-invalid={Boolean(errors.email)}
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="password">Kata sandi</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? "Memproses…" : "Masuk"}
          </Button>
        </form>
      </section>
    </main>
  );
}
