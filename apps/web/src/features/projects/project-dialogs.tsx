"use client";

import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DatePicker } from "@/components/date-picker";
import type { Project, SupervisorResponse } from "@/features/projects/api";
import {
  useCreateProject,
  useCreateSupervisor,
  useSupervisors,
  useUpdateProject,
} from "@/features/projects/hooks";
import { ApiError } from "@/lib/api";
import { parseCalendarDate, toDateParam } from "@/lib/format";

const moneyRegex = /^\d+(\.\d{1,2})?$/;

const projectFormSchema = z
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
    retentionRate: z
      .string()
      .trim()
      .regex(moneyRegex, "Retensi harus berupa angka valid")
      .optional(),
    warrantyDuration: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 0),
        "Masa garansi harus berupa bilangan bulat >= 0",
      )
      .optional(),
    supervisorEmail: z
      .string()
      .trim()
      .email("Pilih atau masukkan email supervisor yang valid"),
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

type ProjectFormValues = z.infer<typeof projectFormSchema>;
type CreateSupervisorValues = z.infer<typeof createSupervisorSchema>;

export function CreateSupervisorDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (supervisor: SupervisorResponse) => void;
}) {
  const createSupervisorMutation = useCreateSupervisor();

  const form = useForm<CreateSupervisorValues>({
    resolver: zodResolver(createSupervisorSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: CreateSupervisorValues) {
    try {
      const created = await createSupervisorMutation.mutateAsync(values);
      form.reset();
      onOpenChange(false);
      onCreated?.(created);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        form.setError("email", { message: err.message });
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tambah Supervisor Baru</DialogTitle>
          <DialogDescription>
            Akun supervisor yang dibuat akan otomatis dipilih pada formulir proyek.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="sup-name">Nama Lengkap</Label>
            <Input
              id="sup-name"
              placeholder="Contoh: Budi Santoso"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="sup-email">Email</Label>
            <Input
              id="sup-email"
              type="email"
              placeholder="supervisor@reaksi-corp.com"
              {...form.register("email")}
            />
            {form.formState.errors.email && (
              <p className="text-xs text-destructive">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="sup-password">Kata Sandi</Label>
            <Input
              id="sup-password"
              type="password"
              placeholder="Minimal 8 karakter"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={createSupervisorMutation.isPending}>
              {createSupervisorMutation.isPending ? "Membuat…" : "Buat Supervisor"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  project,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, runs in edit mode; otherwise runs in create mode. */
  project?: Project | null;
}) {
  const isEdit = Boolean(project);
  const createProjectMutation = useCreateProject();
  const updateProjectMutation = useUpdateProject();
  const supervisorsQuery = useSupervisors(open);

  const [supervisorOpen, setSupervisorOpen] = useState(false);
  const [createdSupervisor, setCreatedSupervisor] =
    useState<SupervisorResponse | null>(null);

  const todayStr = toDateParam(new Date());

  const form = useForm<ProjectFormValues>({
    resolver: zodResolver(projectFormSchema),
    defaultValues: {
      name: "",
      description: "",
      startDate: todayStr,
      endDate: todayStr,
      contractValue: "",
      initialCapital: "",
      retentionRate: "10",
      warrantyDuration: "3",
      supervisorEmail: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    if (project) {
      form.reset({
        name: project.name,
        description: project.description ?? "",
        startDate: project.startDate.slice(0, 10),
        endDate: project.endDate.slice(0, 10),
        contractValue: project.contractValue,
        initialCapital: project.initialCapital,
        retentionRate: project.retentionRate,
        warrantyDuration: String(project.warrantyDuration),
        supervisorEmail: project.supervisor.email,
      });
    } else {
      form.reset({
        name: "",
        description: "",
        startDate: todayStr,
        endDate: todayStr,
        contractValue: "",
        initialCapital: "",
        retentionRate: "10",
        warrantyDuration: "3",
        supervisorEmail: supervisorsQuery.data?.[0]?.email ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project]);

  const supervisorOptions = (() => {
    const list = supervisorsQuery.data ? [...supervisorsQuery.data] : [];
    const ensureSupervisor = (sup: { id: string; name: string; email: string }) => {
      if (!list.some((s) => s.email.toLowerCase() === sup.email.toLowerCase())) {
        list.push({ ...sup, role: "SUPERVISOR" });
      }
    };
    if (project?.supervisor) ensureSupervisor(project.supervisor);
    if (createdSupervisor) ensureSupervisor(createdSupervisor);
    return list;
  })();

  const isBusy = createProjectMutation.isPending || updateProjectMutation.isPending;

  async function onSubmit(values: ProjectFormValues) {
    try {
      if (isEdit && project) {
        await updateProjectMutation.mutateAsync({
          id: project.id,
          data: {
            name: values.name,
            description: values.description || null,
            startDate: values.startDate,
            endDate: values.endDate,
            contractValue: values.contractValue,
            initialCapital: values.initialCapital,
            ...(values.retentionRate ? { retentionRate: values.retentionRate } : {}),
            ...(values.warrantyDuration !== undefined && values.warrantyDuration !== ""
              ? { warrantyDuration: Number(values.warrantyDuration) }
              : {}),
            supervisorEmail: values.supervisorEmail,
          },
        });
      } else {
        await createProjectMutation.mutateAsync({
          name: values.name,
          ...(values.description ? { description: values.description } : {}),
          startDate: values.startDate,
          endDate: values.endDate,
          contractValue: values.contractValue,
          initialCapital: values.initialCapital,
          supervisorEmail: values.supervisorEmail,
        });
      }
      setCreatedSupervisor(null);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        form.setError("supervisorEmail", { message: err.message });
      }
    }
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) setCreatedSupervisor(null);
          onOpenChange(next);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {isEdit ? "Edit Proyek" : "Buat Proyek Baru"}
            </DialogTitle>
            <DialogDescription>
              {isEdit
                ? "Perbarui informasi proyek dan supervisor penanggung jawab."
                : "Isi detail proyek dan pilih supervisor penanggung jawab."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="proj-name">Nama Proyek</Label>
              <Input
                id="proj-name"
                placeholder="Contoh: Perawatan Taman Summarecon"
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="proj-desc">Deskripsi (opsional)</Label>
              <Textarea
                id="proj-desc"
                rows={2}
                placeholder="Lingkup pekerjaan landscape…"
                {...form.register("description")}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="proj-start">Tanggal Mulai</Label>
                <Controller
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <DatePicker
                      id="proj-start"
                      value={field.value ? parseCalendarDate(field.value) : undefined}
                      onChange={(d) => field.onChange(toDateParam(d))}
                    />
                  )}
                />
                {form.formState.errors.startDate && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.startDate.message}
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="proj-end">Tanggal Selesai</Label>
                <Controller
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <DatePicker
                      id="proj-end"
                      value={field.value ? parseCalendarDate(field.value) : undefined}
                      onChange={(d) => field.onChange(toDateParam(d))}
                    />
                  )}
                />
                {form.formState.errors.endDate && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.endDate.message}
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
                  {...form.register("contractValue")}
                />
                {form.formState.errors.contractValue && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.contractValue.message}
                  </p>
                )}
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="proj-capital">Modal Awal (Rp)</Label>
                <Input
                  id="proj-capital"
                  inputMode="numeric"
                  placeholder="150000000"
                  {...form.register("initialCapital")}
                />
                {form.formState.errors.initialCapital && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.initialCapital.message}
                  </p>
                )}
              </div>
            </div>

            {isEdit && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="proj-retention">Retensi (%)</Label>
                  <Input
                    id="proj-retention"
                    inputMode="decimal"
                    placeholder="10.00"
                    {...form.register("retentionRate")}
                  />
                  {form.formState.errors.retentionRate && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.retentionRate.message}
                    </p>
                  )}
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="proj-warranty">Masa Garansi (bulan)</Label>
                  <Input
                    id="proj-warranty"
                    inputMode="numeric"
                    placeholder="3"
                    {...form.register("warrantyDuration")}
                  />
                  {form.formState.errors.warrantyDuration && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.warrantyDuration.message}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="proj-sup-select">Supervisor</Label>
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

              {supervisorOptions.length > 0 ? (
                <Controller
                  control={form.control}
                  name="supervisorEmail"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="proj-sup-select" className="w-full">
                        <SelectValue placeholder="Pilih supervisor…" />
                      </SelectTrigger>
                      <SelectContent>
                        {supervisorOptions.map((sup) => (
                          <SelectItem key={sup.id} value={sup.email}>
                            {sup.name} ({sup.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              ) : (
                <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
                  {supervisorsQuery.isLoading
                    ? "Memuat daftar supervisor…"
                    : "Belum ada akun supervisor. Klik Tambah Supervisor untuk membuat akun baru terlebih dahulu."}
                </div>
              )}

              {createdSupervisor && (
                <p className="rounded-md bg-secondary px-2.5 py-1.5 text-xs text-secondary-foreground">
                  Dipilih otomatis:{" "}
                  <strong>{createdSupervisor.name}</strong> (
                  {createdSupervisor.email})
                </p>
              )}

              {form.formState.errors.supervisorEmail && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.supervisorEmail.message}
                </p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={isBusy}>
                {isBusy
                  ? "Menyimpan…"
                  : isEdit
                    ? "Simpan Perubahan"
                    : "Simpan Proyek"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CreateSupervisorDialog
        open={supervisorOpen}
        onOpenChange={setSupervisorOpen}
        onCreated={(sup) => {
          setCreatedSupervisor(sup);
          form.setValue("supervisorEmail", sup.email, { shouldValidate: true });
          form.clearErrors("supervisorEmail");
        }}
      />
    </>
  );
}
