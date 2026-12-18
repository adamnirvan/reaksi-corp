"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AlertTriangle, Plus } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DatePicker } from "@/components/date-picker";
import { PageEmpty, PageError, PageLoading } from "@/components/page-states";
import { useUser } from "@/features/auth/user-context";
import { canManagePayroll } from "@/features/payroll/api";
import { useCreatePayroll, usePayrolls } from "@/features/payroll/hooks";
import { useProjects } from "@/features/projects/hooks";
import { formatDate, parseCalendarDate, toDateParam } from "@/lib/format";

const createPayrollSchema = z
  .object({
    projectId: z.string().min(1, "Proyek wajib dipilih"),
    startDate: z.string().min(1, "Tanggal awal wajib diisi"),
    endDate: z.string().min(1, "Tanggal akhir wajib diisi"),
  })
  .refine((v) => v.startDate <= v.endDate, {
    message: "Tanggal akhir tidak boleh sebelum tanggal mulai",
    path: ["endDate"],
  });

type CreatePayrollValues = z.infer<typeof createPayrollSchema>;

export default function PayrollPage() {
  const router = useRouter();
  const user = useUser();
  const canManage = canManagePayroll(user?.role);

  const projectsQuery = useProjects();
  const payrollsQuery = usePayrolls();
  const createPayrollMutation = useCreatePayroll();

  const [projectFilter, setProjectFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const todayStr = toDateParam(new Date());

  const form = useForm<CreatePayrollValues>({
    resolver: zodResolver(createPayrollSchema),
    defaultValues: {
      projectId: "",
      startDate: todayStr,
      endDate: todayStr,
    },
  });

  const watchedProjectId = form.watch("projectId");
  const watchedStart = form.watch("startDate");
  const watchedEnd = form.watch("endDate");

  const overlappingPayrolls = useMemo(() => {
    if (!watchedProjectId || !watchedStart || !watchedEnd) return [];
    if (watchedStart > watchedEnd) return [];
    return (payrollsQuery.data ?? []).filter((p) => {
      if (p.projectId !== watchedProjectId) return false;
      const pStart = p.startDate.slice(0, 10);
      const pEnd = p.endDate.slice(0, 10);
      return pStart <= watchedEnd && watchedStart <= pEnd;
    });
  }, [payrollsQuery.data, watchedProjectId, watchedStart, watchedEnd]);

  const filteredPayrolls = useMemo(() => {
    const items = payrollsQuery.data ?? [];
    if (projectFilter === "ALL") return items;
    return items.filter((p) => p.projectId === projectFilter);
  }, [payrollsQuery.data, projectFilter]);

  function openCreateDialog() {
    setSubmitError("");
    const defaultProj =
      projectFilter !== "ALL"
        ? projectFilter
        : projectsQuery.data?.[0]?.id ?? "";
    form.reset({
      projectId: defaultProj,
      startDate: todayStr,
      endDate: todayStr,
    });
    setCreateOpen(true);
  }

  async function handleCreateSubmit(values: CreatePayrollValues) {
    setSubmitError("");
    try {
      const created = await createPayrollMutation.mutateAsync({
        projectId: values.projectId,
        startDate: values.startDate,
        endDate: values.endDate,
      });
      setCreateOpen(false);
      router.push(`/dashboard/payroll/${created.id}`);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Gagal membuat payroll",
      );
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Payroll
          </h1>
          <p className="text-sm text-muted-foreground">
            Rekapitulasi upah dan lembur pekerja per proyek dan periode.
          </p>
        </div>
        {canManage && (
          <Button
            onClick={openCreateDialog}
            disabled={!projectsQuery.data?.length}
          >
            <Plus className="mr-1.5 size-4" />
            Buat Payroll
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <CardTitle className="text-base">Daftar Payroll</CardTitle>
              <CardDescription>
                Klik baris untuk melihat rincian upah dan status pembayaran
                pekerja.
              </CardDescription>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="pay-filter-project" className="text-xs">
                Filter Proyek
              </Label>
              <Select value={projectFilter} onValueChange={setProjectFilter}>
                <SelectTrigger id="pay-filter-project" className="w-60">
                  <SelectValue placeholder="Semua proyek" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua proyek</SelectItem>
                  {(projectsQuery.data ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {payrollsQuery.isLoading || projectsQuery.isLoading ? (
            <PageLoading rows={5} />
          ) : payrollsQuery.isError ? (
            <PageError
              message={
                payrollsQuery.error instanceof Error
                  ? payrollsQuery.error.message
                  : undefined
              }
              onRetry={() => payrollsQuery.refetch()}
            />
          ) : filteredPayrolls.length === 0 ? (
            <PageEmpty
              title="Belum ada data payroll"
              description={
                payrollsQuery.data && payrollsQuery.data.length > 0
                  ? "Tidak ada payroll untuk proyek yang dipilih."
                  : canManage
                    ? "Buat payroll pertama dari catatan kehadiran pekerja."
                    : "Belum ada payroll yang tersedia untuk proyek Anda."
              }
              action={
                canManage &&
                projectsQuery.data &&
                projectsQuery.data.length > 0 ? (
                  <Button onClick={openCreateDialog}>
                    <Plus className="mr-1.5 size-4" />
                    Buat Payroll
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Proyek</TableHead>
                    <TableHead>Periode</TableHead>
                    <TableHead className="text-right">Jumlah Pekerja</TableHead>
                    <TableHead>Progres Pembayaran</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayrolls.map((payroll) => {
                    const totalWorkers = payroll.details.length;
                    const paidCount = payroll.details.filter(
                      (d) => d.status === "PAID",
                    ).length;
                    const allPaid =
                      totalWorkers > 0 && paidCount === totalWorkers;

                    return (
                      <TableRow
                        key={payroll.id}
                        className="cursor-pointer"
                        onClick={() =>
                          router.push(`/dashboard/payroll/${payroll.id}`)
                        }
                      >
                        <TableCell>
                          <Link
                            href={`/dashboard/payroll/${payroll.id}`}
                            className="font-medium text-primary hover:underline"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {payroll.project?.name ?? payroll.projectId}
                          </Link>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(payroll.startDate)} –{" "}
                          {formatDate(payroll.endDate)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {totalWorkers} pekerja
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm tabular-nums">
                              {paidCount} dari {totalWorkers} lunas
                            </span>
                            {allPaid ? (
                              <Badge className="bg-primary text-primary-foreground">
                                Selesai
                              </Badge>
                            ) : (
                              <Badge className="bg-orange text-orange-foreground">
                                Menunggu Bayar
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog Buat Payroll (Director) */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Buat Payroll Baru</DialogTitle>
            <DialogDescription>
              Pilih proyek dan periode kehadiran. Perhitungan nominal upah dan
              lembur dilakukan otomatis oleh backend.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={form.handleSubmit(handleCreateSubmit)}
            className="grid gap-4"
          >
            <div className="grid gap-1.5">
              <Label htmlFor="pay-create-project">Proyek</Label>
              <Controller
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="pay-create-project" className="w-full">
                      <SelectValue placeholder="Pilih proyek…" />
                    </SelectTrigger>
                    <SelectContent>
                      {(projectsQuery.data ?? []).map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {form.formState.errors.projectId && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.projectId.message}
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="pay-create-start">Tanggal Mulai</Label>
                <Controller
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <DatePicker
                      id="pay-create-start"
                      value={
                        field.value ? parseCalendarDate(field.value) : undefined
                      }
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
                <Label htmlFor="pay-create-end">Tanggal Akhir</Label>
                <Controller
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <DatePicker
                      id="pay-create-end"
                      value={
                        field.value ? parseCalendarDate(field.value) : undefined
                      }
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

            {overlappingPayrolls.length > 0 && (
              <Alert className="border-orange/60 bg-orange-soft/50 text-foreground dark:bg-orange-soft/30">
                <AlertTriangle className="size-4" />
                <AlertTitle>Peringatan Periode Beririsan</AlertTitle>
                <AlertDescription className="text-foreground/90">
                  Periode ini beririsan dengan payroll{" "}
                  {overlappingPayrolls
                    .map(
                      (p) =>
                        `${formatDate(p.startDate)} – ${formatDate(p.endDate)}`,
                    )
                    .join(", ")}
                  . Lanjutkan?
                </AlertDescription>
              </Alert>
            )}

            {submitError && (
              <Alert variant="destructive">
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createPayrollMutation.isPending}>
                {createPayrollMutation.isPending
                  ? "Membuat…"
                  : "Buat Payroll"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
