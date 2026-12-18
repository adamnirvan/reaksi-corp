"use client";

import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { addDays, subDays } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Receipt,
  Trash2,
  Users,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DatePicker } from "@/components/date-picker";
import {
  AttendanceStatusBadge,
  ExpenseCategoryBadge,
  PageEmpty,
  PageError,
  PageLoading,
} from "@/components/page-states";
import { useAttendance } from "@/features/attendance/hooks";
import { useCreateDailyReport } from "@/features/daily-reports/hooks";
import { useExpenses } from "@/features/expenses/hooks";
import { useProjects } from "@/features/projects/hooks";
import { useWorkers } from "@/features/workers/hooks";
import {
  ATTENDANCE_STATUS_LABELS,
  EXPENSE_CATEGORY_LABELS,
  formatDate,
  idr,
  parseCalendarDate,
  toDateParam,
  type AttendanceStatus,
  type ExpenseCategory,
} from "@/lib/format";

type ReportAttendanceDraft = {
  selected: boolean;
  status: AttendanceStatus;
  jobTitle: string;
  overtimeHours: string;
};

type ReportExpenseDraft = {
  key: string;
  category: ExpenseCategory;
  description: string;
  amount: string;
};

const trendConfig = {
  presentCount: {
    label: "Pekerja Hadir",
    color: "var(--chart-1)",
  },
  expenseTotal: {
    label: "Pengeluaran (Rp)",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

export default function DailyReportsPage() {
  const projectsQuery = useProjects();
  const workersQuery = useWorkers();

  const [projectId, setProjectId] = useState("");
  const effectiveProjectId = projectId || projectsQuery.data?.[0]?.id || "";
  const [selectedDate, setSelectedDate] = useState(() => toDateParam(new Date()));

  const attendanceQuery = useAttendance(
    effectiveProjectId ? { projectId: effectiveProjectId } : undefined,
  );
  const expensesQuery = useExpenses(
    effectiveProjectId ? { projectId: effectiveProjectId } : undefined,
  );
  const createReportMutation = useCreateDailyReport();

  const dayAttendances = useMemo(() => {
    if (!effectiveProjectId) return [];
    return (attendanceQuery.data ?? []).filter(
      (a) => a.date.slice(0, 10) === selectedDate,
    );
  }, [attendanceQuery.data, effectiveProjectId, selectedDate]);

  const dayExpenses = useMemo(() => {
    if (!effectiveProjectId) return [];
    return (expensesQuery.data ?? []).filter(
      (e) => e.date.slice(0, 10) === selectedDate,
    );
  }, [expensesQuery.data, effectiveProjectId, selectedDate]);

  const statusCounts = useMemo(() => {
    const counts: Record<AttendanceStatus, number> = {
      PRESENT: 0,
      SICK: 0,
      LEAVE: 0,
      ABSENT: 0,
    };
    for (const a of dayAttendances) {
      counts[a.status] = (counts[a.status] ?? 0) + 1;
    }
    return counts;
  }, [dayAttendances]);

  const totalOvertimeHours = useMemo(() => {
    return dayAttendances
      .reduce((acc, a) => acc.plus(new Decimal(a.overtimeHours || "0")), new Decimal(0))
      .toFixed(1);
  }, [dayAttendances]);

  const totalDayExpenses = useMemo(() => {
    return dayExpenses.reduce(
      (acc, e) => acc.plus(new Decimal(e.amount || "0")),
      new Decimal(0),
    );
  }, [dayExpenses]);

  const trendData = useMemo(() => {
    if (!effectiveProjectId) return [];
    const anchor = parseCalendarDate(selectedDate);
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      days.push(toDateParam(subDays(anchor, i)));
    }
    return days.map((day) => {
      const presentCount = (attendanceQuery.data ?? []).filter(
        (a) => a.date.slice(0, 10) === day && a.status === "PRESENT",
      ).length;
      const expenseTotal = (expensesQuery.data ?? [])
        .filter((e) => e.date.slice(0, 10) === day)
        .reduce(
          (acc, e) => acc.plus(new Decimal(e.amount || "0")),
          new Decimal(0),
        )
        .toNumber();

      return {
        date: day,
        label: formatDate(day, "dd MMM"),
        presentCount,
        expenseTotal,
      };
    });
  }, [attendanceQuery.data, expensesQuery.data, effectiveProjectId, selectedDate]);

  // Modal Buat Laporan Harian
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formDate, setFormDate] = useState(selectedDate);
  const [attDrafts, setAttDrafts] = useState<Record<string, ReportAttendanceDraft>>({});
  const [expDrafts, setExpDrafts] = useState<ReportExpenseDraft[]>([
    { key: "exp-1", category: "MATERIAL", description: "", amount: "" },
  ]);
  const [formError, setFormError] = useState("");

  const activeWorkers = useMemo(
    () => (workersQuery.data ?? []).filter((w) => w.isActive),
    [workersQuery.data],
  );

  const recordedOnFormDate = useMemo(() => {
    return new Set(
      (attendanceQuery.data ?? [])
        .filter((a) => a.date.slice(0, 10) === formDate)
        .map((a) => a.workerId),
    );
  }, [attendanceQuery.data, formDate]);

  function openReportDialog() {
    setFormDate(selectedDate);
    setFormError("");
    const initialDrafts: Record<string, ReportAttendanceDraft> = {};
    for (const w of activeWorkers) {
      initialDrafts[w.id] = {
        selected: false,
        status: "PRESENT",
        jobTitle: w.defaultJobTitle ?? "",
        overtimeHours: "0",
      };
    }
    setAttDrafts(initialDrafts);
    setExpDrafts([
      {
        key: `exp-${Date.now()}`,
        category: "MATERIAL",
        description: "",
        amount: "",
      },
    ]);
    setDialogOpen(true);
  }

  function addExpenseRow() {
    setExpDrafts((prev) => [
      ...prev,
      {
        key: `exp-${Date.now()}-${prev.length}`,
        category: "MATERIAL",
        description: "",
        amount: "",
      },
    ]);
  }

  function removeExpenseRow(key: string) {
    setExpDrafts((prev) => prev.filter((item) => item.key !== key));
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    if (!effectiveProjectId) {
      setFormError("Pilih proyek terlebih dahulu.");
      return;
    }

    const attendances = activeWorkers
      .filter((w) => !recordedOnFormDate.has(w.id) && attDrafts[w.id]?.selected)
      .map((w) => {
        const d = attDrafts[w.id];
        const isPresent = d.status === "PRESENT";
        return {
          workerId: w.id,
          status: d.status,
          ...(d.jobTitle.trim() ? { jobTitle: d.jobTitle.trim() } : {}),
          dailyWage: isPresent ? String(w.defaultDailyWage ?? "0") : "0",
          overtimeHours: isPresent ? d.overtimeHours.trim() || "0" : "0",
          overtimeAmount: "0",
        };
      });

    const nonEmptyExpenses = expDrafts.filter(
      (item) => item.description.trim() || item.amount.trim(),
    );

    for (const exp of nonEmptyExpenses) {
      if (!exp.description.trim()) {
        setFormError("Deskripsi pengeluaran wajib diisi untuk setiap baris.");
        return;
      }
      if (!/^\d+(\.\d{1,2})?$/.test(exp.amount.trim()) || Number(exp.amount) <= 0) {
        setFormError("Nominal pengeluaran harus berupa angka lebih dari 0.");
        return;
      }
    }

    const expenses = nonEmptyExpenses.map((exp) => ({
      category: exp.category,
      description: exp.description.trim(),
      amount: exp.amount.trim(),
    }));

    if (attendances.length === 0 && expenses.length === 0) {
      setFormError(
        "Laporan harian harus memiliki minimal satu presensi atau satu pengeluaran.",
      );
      return;
    }

    try {
      await createReportMutation.mutateAsync({
        projectId: effectiveProjectId,
        date: formDate,
        ...(attendances.length > 0 ? { attendances } : {}),
        ...(expenses.length > 0 ? { expenses } : {}),
      });

      setSelectedDate(formDate);
      setDialogOpen(false);
    } catch {
      // Ditangani oleh onError toast pada useCreateDailyReport
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Laporan Harian
          </h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan kehadiran dan pengeluaran harian proyek serta tren 7 hari
            terakhir.
          </p>
        </div>
        <Button onClick={openReportDialog} disabled={!effectiveProjectId}>
          <Plus className="mr-1.5 size-4" />
          Buat Laporan Harian
        </Button>
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4 pt-4">
          <div className="grid gap-1.5">
            <Label htmlFor="dr-project">Proyek</Label>
            <Select value={effectiveProjectId} onValueChange={setProjectId}>
              <SelectTrigger id="dr-project" className="w-64">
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
          </div>

          <div className="grid gap-1.5">
            <Label>Tanggal Laporan</Label>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Hari sebelumnya"
                onClick={() =>
                  setSelectedDate(
                    toDateParam(subDays(parseCalendarDate(selectedDate), 1)),
                  )
                }
              >
                <ChevronLeft className="size-4" />
              </Button>
              <DatePicker
                value={parseCalendarDate(selectedDate)}
                onChange={(d) => setSelectedDate(toDateParam(d))}
                ariaLabel="Pilih tanggal laporan"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Hari berikutnya"
                onClick={() =>
                  setSelectedDate(
                    toDateParam(addDays(parseCalendarDate(selectedDate), 1)),
                  )
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {projectsQuery.isLoading ||
      (effectiveProjectId && (attendanceQuery.isLoading || expensesQuery.isLoading)) ? (
        <PageLoading rows={5} />
      ) : projectsQuery.isError ? (
        <PageError
          message={
            projectsQuery.error instanceof Error
              ? projectsQuery.error.message
              : undefined
          }
          onRetry={() => projectsQuery.refetch()}
        />
      ) : !effectiveProjectId ? (
        <PageEmpty title="Belum ada proyek tersedia" />
      ) : attendanceQuery.isError || expensesQuery.isError ? (
        <PageError
          message="Gagal mengambil data kehadiran atau pengeluaran proyek."
          onRetry={() => {
            attendanceQuery.refetch();
            expensesQuery.refetch();
          }}
        />
      ) : (
        <>
          {/* Ringkasan Harian */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Users className="size-4 text-primary" />
                  Kehadiran ({formatDate(selectedDate)})
                </CardDescription>
                <CardTitle className="font-display text-2xl tabular-nums">
                  {dayAttendances.length} Pekerja
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5">
                <Badge className="bg-primary text-primary-foreground">
                  Hadir: {statusCounts.PRESENT}
                </Badge>
                <Badge className="bg-orange text-orange-foreground">
                  Sakit: {statusCounts.SICK}
                </Badge>
                <Badge variant="secondary" className="bg-muted text-muted-foreground">
                  Izin: {statusCounts.LEAVE}
                </Badge>
                <Badge variant="destructive">Alfa: {statusCounts.ABSENT}</Badge>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Clock className="size-4 text-primary" />
                  Total Jam Lembur
                </CardDescription>
                <CardTitle className="font-display text-2xl tabular-nums">
                  {totalOvertimeHours} jam
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Dihitung di tampilan dari catatan presensi hari terpilih.
                </p>
              </CardContent>
            </Card>

            <Card className="border-orange/40">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1.5">
                  <Receipt className="size-4 text-foreground" />
                  Total Pengeluaran Hari Ini
                </CardDescription>
                <CardTitle className="font-display text-2xl tabular-nums">
                  {idr(totalDayExpenses)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {dayExpenses.length} transaksi • dihitung di tampilan
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Sumber Data</CardDescription>
                <CardTitle className="text-base">Presensi & Pengeluaran</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Disusun dari data kehadiran dan pengeluaran proyek pada{" "}
                  {formatDate(selectedDate)}.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Grafik Tren 7 Hari Terakhir */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Tren 7 Hari Terakhir (s.d. {formatDate(selectedDate)})
              </CardTitle>
              <CardDescription>
                Perbandingan jumlah pekerja hadir dan total pengeluaran harian.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={trendConfig} className="h-72 w-full">
                <BarChart data={trendData} margin={{ left: 8, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} />
                  <YAxis
                    yAxisId="workers"
                    orientation="left"
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    yAxisId="expenses"
                    orientation="right"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: number) =>
                      v >= 1_000_000
                        ? `${(v / 1_000_000).toFixed(1)}jt`
                        : v >= 1_000
                          ? `${Math.round(v / 1_000)}rb`
                          : String(v)
                    }
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value, name) => {
                          if (name === "expenseTotal") {
                            return (
                              <span className="font-mono font-medium tabular-nums">
                                {idr(Number(value))}
                              </span>
                            );
                          }
                          return (
                            <span className="font-mono font-medium tabular-nums">
                              {String(value)} orang
                            </span>
                          );
                        }}
                      />
                    }
                  />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar
                    yAxisId="workers"
                    dataKey="presentCount"
                    fill="var(--color-presentCount)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    yAxisId="expenses"
                    dataKey="expenseTotal"
                    fill="var(--color-expenseTotal)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Daftar Kehadiran & Pengeluaran Hari Ini */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Daftar Kehadiran ({formatDate(selectedDate)})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {dayAttendances.length === 0 ? (
                  <PageEmpty title="Belum ada presensi pada tanggal ini" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Pekerja</TableHead>
                          <TableHead>Jabatan</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Lembur</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dayAttendances.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell className="font-medium">
                              {a.worker?.name ?? a.workerId}
                            </TableCell>
                            <TableCell>{a.jobTitle || "-"}</TableCell>
                            <TableCell>
                              <AttendanceStatusBadge status={a.status} />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {a.overtimeHours} jam
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Daftar Pengeluaran ({formatDate(selectedDate)})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {dayExpenses.length === 0 ? (
                  <PageEmpty title="Belum ada pengeluaran pada tanggal ini" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Kategori</TableHead>
                          <TableHead>Deskripsi</TableHead>
                          <TableHead>No. Referensi</TableHead>
                          <TableHead className="text-right">Nominal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {dayExpenses.map((e) => (
                          <TableRow key={e.id}>
                            <TableCell>
                              <ExpenseCategoryBadge category={e.category} />
                            </TableCell>
                            <TableCell>{e.description}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {e.referenceNumber || "-"}
                            </TableCell>
                            <TableCell className="text-right font-mono tabular-nums">
                              {idr(e.amount)}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* Dialog Buat Laporan Harian */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Buat Laporan Harian</DialogTitle>
            <DialogDescription>
              Simpan presensi pekerja dan pengeluaran proyek dalam satu transaksi.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitReport} className="grid gap-5">
            <div className="grid gap-1.5 sm:max-w-xs">
              <Label htmlFor="dr-form-date">Tanggal Laporan</Label>
              <DatePicker
                id="dr-form-date"
                value={parseCalendarDate(formDate)}
                onChange={(d) => setFormDate(toDateParam(d))}
              />
            </div>

            {/* Kehadiran */}
            <div className="grid gap-2">
              <Label>Kehadiran Pekerja (opsional jika ada pengeluaran)</Label>
              {activeWorkers.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Tidak ada pekerja aktif.
                </p>
              ) : (
                <div className="max-h-56 overflow-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-10">Pilih</TableHead>
                        <TableHead>Nama</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Jabatan</TableHead>
                        <TableHead className="w-24">Lembur</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeWorkers.map((w) => {
                        const recorded = recordedOnFormDate.has(w.id);
                        const d = attDrafts[w.id] ?? {
                          selected: false,
                          status: "PRESENT" as AttendanceStatus,
                          jobTitle: w.defaultJobTitle ?? "",
                          overtimeHours: "0",
                        };
                        return (
                          <TableRow key={w.id} className={recorded ? "opacity-60" : ""}>
                            <TableCell>
                              <Checkbox
                                checked={d.selected}
                                disabled={recorded}
                                aria-label={`Pilih ${w.name}`}
                                onCheckedChange={(checked) =>
                                  setAttDrafts((prev) => ({
                                    ...prev,
                                    [w.id]: { ...d, selected: Boolean(checked) },
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium">{w.name}</span>
                                {recorded && (
                                  <Badge variant="secondary">Sudah tercatat</Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Select
                                value={d.status}
                                disabled={recorded}
                                onValueChange={(val) =>
                                  setAttDrafts((prev) => ({
                                    ...prev,
                                    [w.id]: {
                                      ...d,
                                      status: val as AttendanceStatus,
                                    },
                                  }))
                                }
                              >
                                <SelectTrigger className="w-28">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {(
                                    Object.keys(
                                      ATTENDANCE_STATUS_LABELS,
                                    ) as AttendanceStatus[]
                                  ).map((st) => (
                                    <SelectItem key={st} value={st}>
                                      {ATTENDANCE_STATUS_LABELS[st]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Input
                                value={d.jobTitle}
                                disabled={recorded}
                                onChange={(e) =>
                                  setAttDrafts((prev) => ({
                                    ...prev,
                                    [w.id]: { ...d, jobTitle: e.target.value },
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min={0}
                                step="0.5"
                                disabled={recorded || d.status !== "PRESENT"}
                                value={d.status === "PRESENT" ? d.overtimeHours : "0"}
                                onChange={(e) =>
                                  setAttDrafts((prev) => ({
                                    ...prev,
                                    [w.id]: { ...d, overtimeHours: e.target.value },
                                  }))
                                }
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>

            {/* Pengeluaran */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label>Pengeluaran Proyek (opsional jika ada presensi)</Label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addExpenseRow}
                >
                  <Plus className="mr-1 size-3.5" />
                  Tambah Baris
                </Button>
              </div>
              <div className="grid gap-2">
                {expDrafts.map((row) => (
                  <div
                    key={row.key}
                    className="grid gap-2 rounded-lg border p-2.5 sm:grid-cols-[150px_1fr_140px_auto]"
                  >
                    <Select
                      value={row.category}
                      onValueChange={(val) =>
                        setExpDrafts((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, category: val as ExpenseCategory }
                              : item,
                          ),
                        )
                      }
                    >
                      <SelectTrigger aria-label="Kategori pengeluaran">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.keys(
                            EXPENSE_CATEGORY_LABELS,
                          ) as ExpenseCategory[]
                        ).map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {EXPENSE_CATEGORY_LABELS[cat]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <Input
                      placeholder="Deskripsi pengeluaran"
                      value={row.description}
                      onChange={(e) =>
                        setExpDrafts((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, description: e.target.value }
                              : item,
                          ),
                        )
                      }
                    />

                    <Input
                      inputMode="numeric"
                      placeholder="Nominal (Rp)"
                      value={row.amount}
                      onChange={(e) =>
                        setExpDrafts((prev) =>
                          prev.map((item) =>
                            item.key === row.key
                              ? { ...item, amount: e.target.value }
                              : item,
                          ),
                        )
                      }
                    />

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Hapus baris pengeluaran"
                      onClick={() => removeExpenseRow(row.key)}
                      disabled={expDrafts.length === 1}
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {formError && (
              <p className="text-sm font-medium text-destructive">{formError}</p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={createReportMutation.isPending}>
                {createReportMutation.isPending
                  ? "Menyimpan…"
                  : "Simpan Laporan Harian"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
