"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarRange, Pencil, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DatePicker } from "@/components/date-picker";
import {
  AttendanceStatusBadge,
  ExpenseCategoryBadge,
  PageEmpty,
  PageError,
  PageLoading,
} from "@/components/page-states";
import { useAttendance } from "@/features/attendance/hooks";
import { useUser } from "@/features/auth/user-context";
import { useProjectCashflow } from "@/features/cashflow/hooks";
import { useExpenses } from "@/features/expenses/hooks";
import { useProject } from "@/features/projects/hooks";
import { ProjectFormDialog } from "@/features/projects/project-dialogs";
import { formatDate, idr, parseCalendarDate, toDateParam } from "@/lib/format";

function ProjectDetailContent() {
  const params = useParams<{ id: string }>();
  const projectId = params.id;
  const user = useUser();
  const isDirector = user?.role === "DIRECTOR";

  const {
    data: project,
    isLoading: projectLoading,
    isError: projectIsError,
    error: projectError,
    refetch: refetchProject,
  } = useProject(projectId);

  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const effectiveStart = periodStart || project?.startDate.slice(0, 10) || "";
  const effectiveEnd = periodEnd || project?.endDate.slice(0, 10) || "";

  const cashflowQuery = useProjectCashflow(projectId, {
    startDate: effectiveStart,
    endDate: effectiveEnd,
  });
  const attendanceQuery = useAttendance({ projectId });
  const expensesQuery = useExpenses({ projectId });

  if (projectLoading) {
    return <PageLoading rows={6} />;
  }

  if (projectIsError || !project) {
    return (
      <div className="grid gap-4">
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/dashboard/projects">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Proyek
          </Link>
        </Button>
        <PageError
          message={
            projectError instanceof Error
              ? projectError.message
              : "Proyek tidak ditemukan"
          }
          onRetry={() => refetchProject()}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
            <Link href="/dashboard/projects">
              <ArrowLeft className="mr-1.5 size-4" />
              Kembali ke Proyek
            </Link>
          </Button>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            {project.name}
          </h1>
          {project.description && (
            <p className="text-sm text-muted-foreground">{project.description}</p>
          )}
        </div>
        {isDirector && (
          <Button variant="outline" onClick={() => setEditOpen(true)}>
            <Pencil className="mr-1.5 size-4" />
            Edit Proyek
          </Button>
        )}
      </div>

      {/* Info Proyek */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Informasi Proyek</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Supervisor</span>
            <div className="flex items-center gap-1.5 font-medium">
              <User className="size-4 text-primary" />
              <span>{project.supervisor.name}</span>
            </div>
            <span className="text-xs text-muted-foreground">
              {project.supervisor.email}
            </span>
          </div>

          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Periode Proyek</span>
            <div className="flex items-center gap-1.5 font-medium">
              <CalendarRange className="size-4 text-primary" />
              <span>
                {formatDate(project.startDate)} – {formatDate(project.endDate)}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              Retensi {project.retentionRate}% • Garansi{" "}
              {project.warrantyDuration} bulan
            </span>
          </div>

          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Nilai Kontrak</span>
            <span className="font-display text-xl font-semibold tabular-nums">
              {idr(project.contractValue)}
            </span>
          </div>

          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">Modal Awal</span>
            <span className="font-display text-xl font-semibold tabular-nums">
              {idr(project.initialCapital)}
            </span>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="summary" className="grid gap-4">
        <TabsList className="w-fit">
          <TabsTrigger value="summary">Ringkasan</TabsTrigger>
          <TabsTrigger value="attendance">Kehadiran</TabsTrigger>
          <TabsTrigger value="expenses">Pengeluaran</TabsTrigger>
        </TabsList>

        {/* Tab Ringkasan (Cashflow) */}
        <TabsContent value="summary" className="grid gap-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <CardTitle className="text-base">Arus Kas Proyek</CardTitle>
                  <CardDescription>
                    Ringkasan kas masuk dan keluar pada periode terpilih.
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div className="grid gap-1">
                    <Label htmlFor="cf-start" className="text-xs">
                      Dari
                    </Label>
                    <DatePicker
                      id="cf-start"
                      value={effectiveStart ? parseCalendarDate(effectiveStart) : undefined}
                      onChange={(d) => setPeriodStart(toDateParam(d))}
                    />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="cf-end" className="text-xs">
                      Sampai
                    </Label>
                    <DatePicker
                      id="cf-end"
                      value={effectiveEnd ? parseCalendarDate(effectiveEnd) : undefined}
                      onChange={(d) => setPeriodEnd(toDateParam(d))}
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4">
              {cashflowQuery.isLoading ? (
                <PageLoading rows={3} />
              ) : cashflowQuery.isError ? (
                <PageError
                  message={
                    cashflowQuery.error instanceof Error
                      ? cashflowQuery.error.message
                      : undefined
                  }
                  onRetry={() => cashflowQuery.refetch()}
                />
              ) : cashflowQuery.data ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border p-3.5">
                      <p className="text-xs text-muted-foreground">Saldo Awal</p>
                      <p className="mt-1 font-display text-lg font-semibold tabular-nums">
                        {idr(cashflowQuery.data.summary.openingBalance)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-3.5">
                      <p className="text-xs text-muted-foreground">Total Penerimaan</p>
                      <p className="mt-1 font-display text-lg font-semibold text-primary tabular-nums">
                        {idr(cashflowQuery.data.summary.totalIncome)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-orange/40 bg-orange-soft/30 p-3.5">
                      <p className="text-xs text-muted-foreground">Total Pengeluaran</p>
                      <p className="mt-1 font-display text-lg font-semibold tabular-nums">
                        {idr(cashflowQuery.data.summary.totalExpenses)}
                      </p>
                    </div>
                    <div className="rounded-lg border bg-secondary/50 p-3.5">
                      <p className="text-xs text-muted-foreground">Saldo Akhir</p>
                      <p className="mt-1 font-display text-lg font-semibold text-primary tabular-nums">
                        {idr(cashflowQuery.data.summary.closingBalance)}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">
                        Pengeluaran Operasional
                      </p>
                      <p className="font-semibold tabular-nums">
                        {idr(cashflowQuery.data.summary.totalExpenseRecords)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">
                        Payroll Dibayar
                      </p>
                      <p className="font-semibold tabular-nums">
                        {idr(cashflowQuery.data.summary.totalPayrollPaid)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">
                        Payroll Belum Dibayar ({cashflowQuery.data.summary.unpaidPayrollCount})
                      </p>
                      <p className="font-semibold tabular-nums">
                        {idr(cashflowQuery.data.summary.unpaidPayroll)}
                      </p>
                    </div>
                  </div>

                  {cashflowQuery.data.transactions.length === 0 ? (
                    <PageEmpty
                      title="Belum ada transaksi arus kas pada periode ini"
                      description="Ubah rentang tanggal untuk melihat transaksi di periode lain."
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Tanggal</TableHead>
                            <TableHead>Arah</TableHead>
                            <TableHead>Tipe</TableHead>
                            <TableHead>Keterangan</TableHead>
                            <TableHead className="text-right">Nominal</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {cashflowQuery.data.transactions.map((tx) => (
                            <TableRow key={tx.id}>
                              <TableCell className="whitespace-nowrap">
                                {formatDate(tx.date)}
                              </TableCell>
                              <TableCell>
                                {tx.direction === "IN" ? (
                                  <Badge className="bg-primary text-primary-foreground">
                                    Masuk
                                  </Badge>
                                ) : (
                                  <Badge className="bg-orange text-orange-foreground">
                                    Keluar
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>{tx.type}</TableCell>
                              <TableCell>{tx.description}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums">
                                {idr(tx.amount)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab Kehadiran (Read-only) */}
        <TabsContent value="attendance">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Riwayat Kehadiran Proyek</CardTitle>
              <CardDescription>
                Catatan kehadiran pekerja yang terhubung ke proyek ini.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {attendanceQuery.isLoading ? (
                <PageLoading rows={4} />
              ) : attendanceQuery.isError ? (
                <PageError
                  message={
                    attendanceQuery.error instanceof Error
                      ? attendanceQuery.error.message
                      : undefined
                  }
                  onRetry={() => attendanceQuery.refetch()}
                />
              ) : !attendanceQuery.data?.length ? (
                <PageEmpty title="Belum ada catatan kehadiran untuk proyek ini" />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tanggal</TableHead>
                        <TableHead>Pekerja</TableHead>
                        <TableHead>Jabatan</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Lembur (Jam)</TableHead>
                        {isDirector && (
                          <TableHead className="text-right">Upah Harian</TableHead>
                        )}
                        {isDirector && (
                          <TableHead className="text-right">Upah Lembur</TableHead>
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {attendanceQuery.data.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell className="whitespace-nowrap">
                            {formatDate(row.date)}
                          </TableCell>
                          <TableCell className="font-medium">
                            {row.worker?.name ?? row.workerId}
                          </TableCell>
                          <TableCell>{row.jobTitle || "-"}</TableCell>
                          <TableCell>
                            <AttendanceStatusBadge status={row.status} />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {row.overtimeHours}
                          </TableCell>
                          {isDirector && (
                            <TableCell className="text-right font-mono tabular-nums">
                              {idr(row.dailyWage)}
                            </TableCell>
                          )}
                          {isDirector && (
                            <TableCell className="text-right font-mono tabular-nums">
                              {idr(row.overtimeAmount)}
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
        </TabsContent>

        {/* Tab Pengeluaran (Read-only) */}
        <TabsContent value="expenses">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Riwayat Pengeluaran Proyek</CardTitle>
              <CardDescription>
                Catatan pengeluaran operasional pada proyek ini.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {expensesQuery.isLoading ? (
                <PageLoading rows={4} />
              ) : expensesQuery.isError ? (
                <PageError
                  message={
                    expensesQuery.error instanceof Error
                      ? expensesQuery.error.message
                      : undefined
                  }
                  onRetry={() => expensesQuery.refetch()}
                />
              ) : !expensesQuery.data?.length ? (
                <PageEmpty title="Belum ada catatan pengeluaran untuk proyek ini" />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tanggal</TableHead>
                        <TableHead>Kategori</TableHead>
                        <TableHead>Deskripsi</TableHead>
                        <TableHead>No. Referensi</TableHead>
                        <TableHead className="text-right">Nominal</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {expensesQuery.data.map((exp) => (
                        <TableRow key={exp.id}>
                          <TableCell className="whitespace-nowrap">
                            {formatDate(exp.date)}
                          </TableCell>
                          <TableCell>
                            <ExpenseCategoryBadge category={exp.category} />
                          </TableCell>
                          <TableCell>{exp.description}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {exp.referenceNumber || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">
                            {idr(exp.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ProjectFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        project={project}
      />
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <Suspense fallback={<PageLoading rows={6} />}>
      <ProjectDetailContent />
    </Suspense>
  );
}
