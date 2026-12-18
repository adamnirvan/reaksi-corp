"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Plus, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/date-picker";
import { PageEmpty, PageError, PageLoading } from "@/components/page-states";
import { useUser } from "@/features/auth/user-context";
import {
  useCreateProject,
  useCreateSupervisor,
  useProjects,
} from "@/features/projects/hooks";
import { formatDate, idr, parseCalendarDate, toDateParam } from "@/lib/format";

const moneyRegex = /^\d+(\.\d{1,2})?$/;

const createProjectSchema = z
  .object({
    name: z.string().trim().min(3, "Nama proyek minimal 3 karakter"),
    description: z.string().trim().optional(),
    startDate: z.string().min(1, "Tanggal mulai wajib diisi"),
    endDate: z.string().min(1, "Tanggal selesai wajib diisi"),
    contractValue: z
      .string()
      .trim()
      .regex(moneyRegex, "Nilai kontrak harus berupa angka valid"),
    initialCapital: z
      .string()
      .trim()
      .regex(moneyRegex, "Modal awal harus berupa angka valid"),
    supervisorEmail: z
      .string()
      .trim()
      .email("Masukkan email supervisor yang valid"),
  })
  .refine((v) => v.startDate <= v.endDate, {
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai",
    path: ["endDate"],
  });

const createSupervisorSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  email: z.string().trim().email("Masukkan email yang valid"),
  password: z.string().min(8, "Kata sandi minimal 8 karakter"),
});

type CreateProjectValues = z.infer<typeof createProjectSchema>;
type CreateSupervisorValues = z.infer<typeof createSupervisorSchema>;

export default function ProjectsPage() {
  const router = useRouter();
  const user = useUser();
  const isDirector = user?.role === "DIRECTOR";

  const { data: projects, isLoading, isError, error, refetch } = useProjects();
  const createProjectMutation = useCreateProject();
  const createSupervisorMutation = useCreateSupervisor();

  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [supervisorOpen, setSupervisorOpen] = useState(false);
  const [lastCreatedSupervisor, setLastCreatedSupervisor] = useState<{
    id: string;
    name: string;
    email: string;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (projects ?? []).filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.supervisor.name.toLowerCase().includes(q) ||
        p.supervisor.email.toLowerCase().includes(q)
      );
    });
  }, [projects, search]);

  const todayStr = toDateParam(new Date());

  const projectForm = useForm<CreateProjectValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: "",
      description: "",
      startDate: todayStr,
      endDate: todayStr,
      contractValue: "",
      initialCapital: "",
      supervisorEmail: "",
    },
  });

  const supervisorForm = useForm<CreateSupervisorValues>({
    resolver: zodResolver(createSupervisorSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function handleCreateProject(values: CreateProjectValues) {
    await createProjectMutation.mutateAsync({
      name: values.name,
      ...(values.description ? { description: values.description } : {}),
      startDate: values.startDate,
      endDate: values.endDate,
      contractValue: values.contractValue,
      initialCapital: values.initialCapital,
      supervisorEmail: values.supervisorEmail,
    });
    projectForm.reset({
      name: "",
      description: "",
      startDate: todayStr,
      endDate: todayStr,
      contractValue: "",
      initialCapital: "",
      supervisorEmail: "",
    });
    setLastCreatedSupervisor(null);
    setCreateOpen(false);
  }

  async function handleCreateSupervisor(values: CreateSupervisorValues) {
    const created = await createSupervisorMutation.mutateAsync(values);
    setLastCreatedSupervisor({
      id: created.id,
      name: created.name,
      email: created.email,
    });
    projectForm.setValue("supervisorEmail", created.email, {
      shouldValidate: true,
    });
    supervisorForm.reset();
    setSupervisorOpen(false);
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Proyek
          </h1>
          <p className="text-sm text-muted-foreground">
            {isDirector
              ? "Daftar seluruh proyek landscape, supervisor penanggung jawab, dan nilai kontrak."
              : "Daftar proyek landscape yang ditugaskan kepada Anda."}
          </p>
        </div>
        {isDirector && (
          <Button
            onClick={() => {
              setLastCreatedSupervisor(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="mr-1.5 size-4" />
            Buat Proyek
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Daftar Proyek</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari proyek atau supervisor…"
                aria-label="Cari proyek"
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <PageLoading rows={5} />
          ) : isError ? (
            <PageError
              message={error instanceof Error ? error.message : undefined}
              onRetry={() => refetch()}
            />
          ) : filtered.length === 0 ? (
            <PageEmpty
              title="Belum ada proyek"
              description={
                projects && projects.length > 0
                  ? "Tidak ada proyek yang sesuai dengan kata kunci pencarian."
                  : isDirector
                    ? "Buat proyek pertama untuk mulai mencatat kehadiran dan arus kas."
                    : "Belum ada proyek yang ditugaskan kepada Anda."
              }
              action={
                isDirector && projects && projects.length === 0 ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-1.5 size-4" />
                    Buat Proyek
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Proyek</TableHead>
                    <TableHead>Supervisor</TableHead>
                    <TableHead>Periode</TableHead>
                    <TableHead className="text-right">Nilai Kontrak</TableHead>
                    <TableHead className="text-right">Modal Awal</TableHead>
                    <TableHead className="text-right">Retensi</TableHead>
                    <TableHead className="text-right">Garansi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((project) => (
                    <TableRow
                      key={project.id}
                      className="cursor-pointer"
                      onClick={() =>
                        router.push(`/dashboard/projects/${project.id}`)
                      }
                    >
                      <TableCell>
                        <Link
                          href={`/dashboard/projects/${project.id}`}
                          className="font-medium text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {project.name}
                        </Link>
                        {project.description && (
                          <p className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
                            {project.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="grid">
                          <span className="font-medium">
                            {project.supervisor.name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {project.supervisor.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {formatDate(project.startDate)} –{" "}
                        {formatDate(project.endDate)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {idr(project.contractValue)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {idr(project.initialCapital)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {project.retentionRate}%
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {project.warrantyDuration} bln
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Buat Proyek (Director) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Buat Proyek Baru</DialogTitle>
            <DialogDescription>
              Isi detail proyek dan email supervisor penanggung jawab.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={projectForm.handleSubmit(handleCreateProject)}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="proj-name">Nama Proyek</Label>
              <Input
                id="proj-name"
                placeholder="Contoh: Perawatan Taman Summarecon"
                {...projectForm.register("name")}
              />
              {projectForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {projectForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="proj-desc">Deskripsi (opsional)</Label>
              <Textarea
                id="proj-desc"
                rows={2}
                placeholder="Lingkup pekerjaan landscape…"
                {...projectForm.register("description")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="proj-start">Tanggal Mulai</Label>
                <Controller
                  control={projectForm.control}
                  name="startDate"
                  render={({ field }) => (
                    <DatePicker
                      id="proj-start"
                      value={field.value ? parseCalendarDate(field.value) : undefined}
                      onChange={(d) => field.onChange(toDateParam(d))}
                    />
                  )}
                />
                {projectForm.formState.errors.startDate && (
                  <p className="text-xs text-destructive">
                    {projectForm.formState.errors.startDate.message}
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="proj-end">Tanggal Selesai</Label>
                <Controller
                  control={projectForm.control}
                  name="endDate"
                  render={({ field }) => (
                    <DatePicker
                      id="proj-end"
                      value={field.value ? parseCalendarDate(field.value) : undefined}
                      onChange={(d) => field.onChange(toDateParam(d))}
                    />
                  )}
                />
                {projectForm.formState.errors.endDate && (
                  <p className="text-xs text-destructive">
                    {projectForm.formState.errors.endDate.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="proj-contract">Nilai Kontrak (Rp)</Label>
                <Input
                  id="proj-contract"
                  inputMode="numeric"
                  placeholder="200000000"
                  {...projectForm.register("contractValue")}
                />
                {projectForm.formState.errors.contractValue && (
                  <p className="text-xs text-destructive">
                    {projectForm.formState.errors.contractValue.message}
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="proj-capital">Modal Awal (Rp)</Label>
                <Input
                  id="proj-capital"
                  inputMode="numeric"
                  placeholder="150000000"
                  {...projectForm.register("initialCapital")}
                />
                {projectForm.formState.errors.initialCapital && (
                  <p className="text-xs text-destructive">
                    {projectForm.formState.errors.initialCapital.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="proj-sup-email">Email Supervisor</Label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setSupervisorOpen(true)}
                >
                  <UserPlus className="mr-1.5 size-3.5" />
                  Tambah Supervisor
                </Button>
              </div>
              <Input
                id="proj-sup-email"
                type="email"
                placeholder="supervisor@reaksi-corp.com"
                {...projectForm.register("supervisorEmail")}
              />
              <p className="text-xs text-muted-foreground">
                Daftar supervisor belum tersedia di API; masukkan email supervisor
                terdaftar atau buat akun baru lewat tombol Tambah Supervisor.
              </p>
              {lastCreatedSupervisor && (
                <p className="rounded-md bg-secondary px-2.5 py-1.5 text-xs text-secondary-foreground">
                  Terisi otomatis dari supervisor baru:{" "}
                  <strong>{lastCreatedSupervisor.name}</strong> (ID:{" "}
                  <code>{lastCreatedSupervisor.id}</code>)
                </p>
              )}
              {projectForm.formState.errors.supervisorEmail && (
                <p className="text-xs text-destructive">
                  {projectForm.formState.errors.supervisorEmail.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createProjectMutation.isPending}>
                {createProjectMutation.isPending ? "Menyimpan…" : "Simpan Proyek"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Tambah Supervisor (Director) */}
      <Dialog open={supervisorOpen} onOpenChange={setSupervisorOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Supervisor Baru</DialogTitle>
            <DialogDescription>
              Akun supervisor yang dibuat akan otomatis diisikan ke formulir proyek.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={supervisorForm.handleSubmit(handleCreateSupervisor)}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="sup-name">Nama Lengkap</Label>
              <Input
                id="sup-name"
                placeholder="Contoh: Budi Santoso"
                {...supervisorForm.register("name")}
              />
              {supervisorForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {supervisorForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sup-email">Email</Label>
              <Input
                id="sup-email"
                type="email"
                placeholder="supervisor@reaksi-corp.com"
                {...supervisorForm.register("email")}
              />
              {supervisorForm.formState.errors.email && (
                <p className="text-xs text-destructive">
                  {supervisorForm.formState.errors.email.message}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="sup-password">Kata Sandi</Label>
              <Input
                id="sup-password"
                type="password"
                placeholder="Minimal 8 karakter"
                {...supervisorForm.register("password")}
              />
              {supervisorForm.formState.errors.password && (
                <p className="text-xs text-destructive">
                  {supervisorForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setSupervisorOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createSupervisorMutation.isPending}>
                {createSupervisorMutation.isPending
                  ? "Membuat…"
                  : "Buat Supervisor"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
