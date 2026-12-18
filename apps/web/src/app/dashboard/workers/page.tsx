"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Pencil, Plus, Search, UserCheck, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageEmpty, PageError, PageLoading } from "@/components/page-states";
import { useUser } from "@/features/auth/user-context";
import type { Worker } from "@/features/workers/api";
import {
  useCreateWorker,
  useUpdateWorker,
  useWorkers,
} from "@/features/workers/hooks";
import { idr } from "@/lib/format";

const createWorkerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  phone: z.string().trim().optional(),
  defaultJobTitle: z.string().trim().optional(),
  defaultDailyWage: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0),
      "Masukkan nominal angka yang valid",
    )
    .optional(),
});

const editWorkerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter"),
  phone: z.string().trim().optional(),
  defaultJobTitle: z.string().trim().optional(),
  defaultDailyWage: z
    .string()
    .trim()
    .refine(
      (v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) >= 0,
      "Upah harian harus berupa angka >= 0",
    ),
  isActive: z.boolean(),
});

type CreateValues = z.infer<typeof createWorkerSchema>;
type EditValues = z.infer<typeof editWorkerSchema>;

export default function WorkersPage() {
  const user = useUser();
  const isDirector = user?.role === "DIRECTOR";

  const { data: workers, isLoading, isError, error, refetch } = useWorkers();
  const createMutation = useCreateWorker();
  const updateMutation = useUpdateWorker();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [pendingDeactivate, setPendingDeactivate] = useState<{
    worker: Worker;
    payload: EditValues;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (workers ?? []).filter((w) => {
      if (statusFilter === "ACTIVE" && !w.isActive) return false;
      if (statusFilter === "INACTIVE" && w.isActive) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        (w.defaultJobTitle ?? "").toLowerCase().includes(q) ||
        (w.phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [workers, search, statusFilter]);

  const createForm = useForm<CreateValues>({
    resolver: zodResolver(createWorkerSchema),
    defaultValues: {
      name: "",
      phone: "",
      defaultJobTitle: "",
      defaultDailyWage: "",
    },
  });

  const editForm = useForm<EditValues>({
    resolver: zodResolver(editWorkerSchema),
    defaultValues: {
      name: "",
      phone: "",
      defaultJobTitle: "",
      defaultDailyWage: "0",
      isActive: true,
    },
  });

  function openEdit(worker: Worker) {
    setEditingWorker(worker);
    editForm.reset({
      name: worker.name,
      phone: worker.phone ?? "",
      defaultJobTitle: worker.defaultJobTitle ?? "",
      defaultDailyWage: worker.defaultDailyWage ?? "0",
      isActive: worker.isActive,
    });
  }

  async function handleCreateSubmit(values: CreateValues) {
    try {
      await createMutation.mutateAsync({
        name: values.name,
        ...(values.phone ? { phone: values.phone } : {}),
        ...(values.defaultJobTitle
          ? { defaultJobTitle: values.defaultJobTitle }
          : {}),
        ...(isDirector && values.defaultDailyWage
          ? { defaultDailyWage: values.defaultDailyWage }
          : {}),
      });
      createForm.reset();
      setCreateOpen(false);
    } catch {
      // Ditangani oleh onError toast pada useCreateWorker
    }
  }

  async function handleEditSubmit(values: EditValues) {
    if (!editingWorker) return;
    if (editingWorker.isActive && !values.isActive) {
      setPendingDeactivate({ worker: editingWorker, payload: values });
      return;
    }
    await submitEdit(editingWorker.id, values);
  }

  async function submitEdit(id: string, values: EditValues) {
    try {
      await updateMutation.mutateAsync({
        id,
        data: {
          name: values.name,
          phone: values.phone || null,
          defaultJobTitle: values.defaultJobTitle || null,
          defaultDailyWage: values.defaultDailyWage,
          isActive: values.isActive,
        },
      });
      setEditingWorker(null);
      setPendingDeactivate(null);
    } catch {
      // Ditangani oleh onError toast pada useUpdateWorker
    }
  }

  function promptQuickDeactivate(worker: Worker) {
    setPendingDeactivate({
      worker,
      payload: {
        name: worker.name,
        phone: worker.phone ?? "",
        defaultJobTitle: worker.defaultJobTitle ?? "",
        defaultDailyWage: worker.defaultDailyWage ?? "0",
        isActive: false,
      },
    });
  }

  async function quickActivate(worker: Worker) {
    try {
      await updateMutation.mutateAsync({
        id: worker.id,
        data: { isActive: true },
      });
    } catch {
      // Ditangani oleh onError toast pada useUpdateWorker
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Pekerja
          </h1>
          <p className="text-sm text-muted-foreground">
            {isDirector
              ? "Kelola data pekerja lapangan, jabatan default, upah harian, dan status aktif."
              : "Daftar pekerja aktif untuk pencatatan kehadiran di lapangan."}
          </p>
        </div>
        <Button
          onClick={() => {
            createForm.reset();
            setCreateOpen(true);
          }}
        >
          <Plus className="mr-1.5 size-4" />
          Tambah Pekerja
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Daftar Pekerja</CardTitle>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, jabatan, telepon…"
                  aria-label="Cari pekerja"
                  className="pl-8"
                />
              </div>
              <Select
                value={statusFilter}
                onValueChange={(v) => setStatusFilter(v as "ALL" | "ACTIVE" | "INACTIVE")}
              >
                <SelectTrigger className="w-36" aria-label="Filter status pekerja">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua status</SelectItem>
                  <SelectItem value="ACTIVE">Aktif</SelectItem>
                  <SelectItem value="INACTIVE">Nonaktif</SelectItem>
                </SelectContent>
              </Select>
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
              title="Belum ada pekerja yang sesuai"
              description={
                workers && workers.length > 0
                  ? "Ubah kata kunci pencarian atau filter status."
                  : "Tambahkan pekerja pertama untuk mulai mencatat kehadiran."
              }
              action={
                workers && workers.length === 0 ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-1.5 size-4" />
                    Tambah Pekerja
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama</TableHead>
                    <TableHead>Telepon</TableHead>
                    <TableHead>Jabatan Default</TableHead>
                    <TableHead>Status</TableHead>
                    {isDirector && <TableHead className="text-right">Upah Harian Default</TableHead>}
                    {isDirector && <TableHead className="text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="font-medium">{w.name}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {w.phone || "-"}
                      </TableCell>
                      <TableCell>{w.defaultJobTitle || "-"}</TableCell>
                      <TableCell>
                        {w.isActive ? (
                          <Badge className="bg-primary text-primary-foreground">
                            Aktif
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-muted text-muted-foreground">
                            Nonaktif
                          </Badge>
                        )}
                      </TableCell>
                      {isDirector && (
                        <TableCell className="text-right font-mono tabular-nums">
                          {idr(w.defaultDailyWage)}
                        </TableCell>
                      )}
                      {isDirector && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1.5">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEdit(w)}
                            >
                              <Pencil className="mr-1 size-3.5" />
                              Ubah
                            </Button>
                            {w.isActive ? (
                              <Button
                                variant="outline"
                                size="sm"
                                className="border-orange text-foreground hover:bg-orange-soft"
                                onClick={() => promptQuickDeactivate(w)}
                              >
                                <UserX className="mr-1 size-3.5" />
                                Nonaktifkan
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => quickActivate(w)}
                                disabled={updateMutation.isPending}
                              >
                                <UserCheck className="mr-1 size-3.5" />
                                Aktifkan
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Tambah Pekerja */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Pekerja</DialogTitle>
            <DialogDescription>
              Tambahkan pekerja baru ke daftar master pekerja.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={createForm.handleSubmit(handleCreateSubmit)}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="create-name">Nama Lengkap</Label>
              <Input
                id="create-name"
                placeholder="Contoh: Budi Santoso"
                {...createForm.register("name")}
              />
              {createForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {createForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="create-phone">Nomor Telepon (opsional)</Label>
              <Input
                id="create-phone"
                placeholder="081234567890"
                {...createForm.register("phone")}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="create-job">Jabatan Default (opsional)</Label>
              <Input
                id="create-job"
                placeholder="Contoh: Tukang taman"
                {...createForm.register("defaultJobTitle")}
              />
            </div>

            {isDirector && (
              <div className="grid gap-1.5">
                <Label htmlFor="create-wage">Upah Harian Default (Rp)</Label>
                <Input
                  id="create-wage"
                  inputMode="numeric"
                  placeholder="150000"
                  {...createForm.register("defaultDailyWage")}
                />
                {createForm.formState.errors.defaultDailyWage && (
                  <p className="text-xs text-destructive">
                    {createForm.formState.errors.defaultDailyWage.message}
                  </p>
                )}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Menyimpan…" : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Ubah Pekerja (Director) */}
      <Dialog
        open={Boolean(editingWorker)}
        onOpenChange={(open) => {
          if (!open) setEditingWorker(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Data Pekerja</DialogTitle>
            <DialogDescription>
              Perbarui profil, upah harian default, atau status aktif pekerja.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={editForm.handleSubmit(handleEditSubmit)}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="edit-name">Nama Lengkap</Label>
              <Input id="edit-name" {...editForm.register("name")} />
              {editForm.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-phone">Nomor Telepon</Label>
              <Input id="edit-phone" {...editForm.register("phone")} />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-job">Jabatan Default</Label>
              <Input id="edit-job" {...editForm.register("defaultJobTitle")} />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-wage">Upah Harian Default (Rp)</Label>
              <Input
                id="edit-wage"
                inputMode="numeric"
                {...editForm.register("defaultDailyWage")}
              />
              {editForm.formState.errors.defaultDailyWage && (
                <p className="text-xs text-destructive">
                  {editForm.formState.errors.defaultDailyWage.message}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div className="grid gap-0.5">
                <Label htmlFor="edit-active">Status Aktif</Label>
                <span className="text-xs text-muted-foreground">
                  Pekerja nonaktif tidak muncul di input kehadiran baru.
                </span>
              </div>
              <Controller
                control={editForm.control}
                name="isActive"
                render={({ field }) => (
                  <Switch
                    id="edit-active"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingWorker(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Menyimpan…" : "Simpan Perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Konfirmasi Nonaktifkan Pekerja */}
      <Dialog
        open={Boolean(pendingDeactivate)}
        onOpenChange={(open) => {
          if (!open) setPendingDeactivate(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nonaktifkan Pekerja?</DialogTitle>
            <DialogDescription>
              Pekerja <strong>{pendingDeactivate?.worker.name}</strong> akan
              ditandai nonaktif dan tidak dapat dipilih pada pencatatan kehadiran
              baru. Data riwayat yang sudah tercatat tetap tersimpan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingDeactivate(null)}
            >
              Batal
            </Button>
            <Button
              type="button"
              className="bg-orange text-orange-foreground hover:bg-orange/90"
              disabled={updateMutation.isPending}
              onClick={() => {
                if (!pendingDeactivate) return;
                submitEdit(pendingDeactivate.worker.id, pendingDeactivate.payload);
              }}
            >
              {updateMutation.isPending ? "Memproses…" : "Ya, Nonaktifkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
