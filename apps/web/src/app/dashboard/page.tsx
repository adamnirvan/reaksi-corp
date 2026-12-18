"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Decimal from "decimal.js";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Briefcase,
  Coins,
  Wallet,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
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
import { useUser } from "@/features/auth/user-context";
import { useProjectCashflow } from "@/features/cashflow/hooks";
import { useExpenses } from "@/features/expenses/hooks";
import { useProjects } from "@/features/projects/hooks";
import {
  EXPENSE_CATEGORY_LABELS,
  formatDate,
  idr,
  parseCalendarDate,
  toDateParam,
  type ExpenseCategory,
} from "@/lib/format";

const cashflowTrendConfig = {
  cashIn: {
    label: "Penerimaan",
    color: "var(--chart-1)",
  },
  cashOut: {
    label: "Pengeluaran",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const categoryChartConfig = {
  total: {
    label: "Pengeluaran",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig;

const CATEGORY_COLORS: string[] = [
  "var(--chart-2)",
  "var(--chart-1)",
  "var(--chart-4)",
  "var(--chart-3)",
  "var(--chart-5)",
  "var(--chart-2)",
];

export default function DashboardPage() {
  const user = useUser();
  const projectsQuery = useProjects();

  const [projectId, setProjectId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const selectedProject =
    projectsQuery.data?.find((p) => p.id === projectId) ??
    projectsQuery.data?.[0];
  const effectiveProjectId = selectedProject?.id ?? "";
  const effectiveStartDate =
    startDate || selectedProject?.startDate.slice(0, 10) || "";
  const effectiveEndDate =
    endDate || selectedProject?.endDate.slice(0, 10) || "";

  function handleSelectProject(nextId: string) {
    setProjectId(nextId);
    const proj = projectsQuery.data?.find((p) => p.id === nextId);
    if (proj) {
      setStartDate(proj.startDate.slice(0, 10));
      setEndDate(proj.endDate.slice(0, 10));
    }
  }

  const cashflowQuery = useProjectCashflow(effectiveProjectId || undefined, {
    startDate: effectiveStartDate,
    endDate: effectiveEndDate,
  });
  const attendanceQuery = useAttendance(
    effectiveProjectId ? { projectId: effectiveProjectId } : undefined,
  );
  const expensesQuery = useExpenses(
    effectiveProjectId ? { projectId: effectiveProjectId } : undefined,
  );

  const periodExpenses = useMemo(() => {
    return (expensesQuery.data ?? []).filter((e) => {
      const d = e.date.slice(0, 10);
      if (effectiveStartDate && d < effectiveStartDate) return false;
      if (effectiveEndDate && d > effectiveEndDate) return false;
      return true;
    });
  }, [expensesQuery.data, effectiveStartDate, effectiveEndDate]);

  const expenseByCategory = useMemo(() => {
    const totals = new Map<string, Decimal>();
    for (const exp of periodExpenses) {
      const prev = totals.get(exp.category) ?? new Decimal(0);
      totals.set(exp.category, prev.plus(new Decimal(exp.amount || "0")));
    }
    return Array.from(totals.entries()).map(([category, amount], idx) => ({
      category,
      label:
        EXPENSE_CATEGORY_LABELS[category as ExpenseCategory] ?? category,
      total: amount.toNumber(),
      fill: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));
  }, [periodExpenses]);

  const cashflowTrend = useMemo(() => {
    const txs = cashflowQuery.data?.transactions ?? [];
    const byDate = new Map<string, { inSum: Decimal; outSum: Decimal }>();
    for (const tx of txs) {
      const entry = byDate.get(tx.date) ?? {
        inSum: new Decimal(0),
        outSum: new Decimal(0),
      };
      const amt = new Decimal(tx.amount || "0");
      if (tx.direction === "IN") {
        entry.inSum = entry.inSum.plus(amt);
      } else {
        entry.outSum = entry.outSum.plus(amt);
      }
      byDate.set(tx.date, entry);
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        label: formatDate(date, "dd MMM"),
        cashIn: val.inSum.toNumber(),
        cashOut: val.outSum.toNumber(),
      }));
  }, [cashflowQuery.data]);

  const recentAttendance = (attendanceQuery.data ?? []).slice(0, 5);
  const recentExpenses = (expensesQuery.data ?? []).slice(0, 5);

  const greetingName = user?.name?.split(" ")[0] ?? user?.email ?? "rekan";

  return (
    <div className="grid gap-6">
      {/* Header & Filters */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Halo, {greetingName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Ringkasan arus kas, kehadiran, dan pengeluaran proyek landscape.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="grid gap-1">
            <Label htmlFor="dash-project" className="text-xs">
              Proyek
            </Label>
            <Select value={effectiveProjectId} onValueChange={handleSelectProject}>
              <SelectTrigger id="dash-project" className="w-60">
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

          <div className="grid gap-1">
            <Label htmlFor="dash-start" className="text-xs">
              Mulai
            </Label>
            <DatePicker
              id="dash-start"
              value={effectiveStartDate ? parseCalendarDate(effectiveStartDate) : undefined}
              onChange={(d) => setStartDate(toDateParam(d))}
            />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="dash-end" className="text-xs">
              Sampai
            </Label>
            <DatePicker
              id="dash-end"
              value={effectiveEndDate ? parseCalendarDate(effectiveEndDate) : undefined}
              onChange={(d) => setEndDate(toDateParam(d))}
            />
          </div>
        </div>
      </div>

      {projectsQuery.isLoading ? (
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
      ) : !projectsQuery.data?.length ? (
        <PageEmpty
          title="Belum ada proyek terdaftar"
          description="Tambahkan proyek di menu Proyek untuk melihat laporan arus kas dan aktivitas lapangan."
          action={
            <Button asChild>
              <Link href="/dashboard/projects">Buka Menu Proyek</Link>
            </Button>
          }
        />
      ) : cashflowQuery.isLoading ? (
        <PageLoading rows={5} />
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
          {/* Summary Cards from GET /cashflow/{projectId} */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Nilai Kontrak</span>
                  <Briefcase className="size-4 text-primary" />
                </CardDescription>
                <CardTitle className="font-display text-2xl tabular-nums">
                  {idr(cashflowQuery.data.project.contractValue)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Modal awal: {idr(cashflowQuery.data.summary.initialCapital)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Total Penerimaan (Periode)</span>
                  <ArrowDownLeft className="size-4 text-primary" />
                </CardDescription>
                <CardTitle className="font-display text-2xl text-primary tabular-nums">
                  {idr(cashflowQuery.data.summary.totalIncome)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Saldo awal periode:{" "}
                  {idr(cashflowQuery.data.summary.openingBalance)}
                </p>
              </CardContent>
            </Card>

            <Card className="border-orange/40">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Total Pengeluaran (Periode)</span>
                  <ArrowUpRight className="size-4 text-foreground" />
                </CardDescription>
                <CardTitle className="font-display text-2xl tabular-nums">
                  {idr(cashflowQuery.data.summary.totalExpenses)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Operasional {idr(cashflowQuery.data.summary.totalExpenseRecords)}{" "}
                  • Payroll {idr(cashflowQuery.data.summary.totalPayrollPaid)}
                </p>
              </CardContent>
            </Card>

            <Card className="bg-primary text-primary-foreground sm:col-span-2 lg:col-span-2">
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between text-primary-foreground/80">
                  <span>Sisa Kas / Saldo Akhir Periode</span>
                  <Wallet className="size-4" />
                </CardDescription>
                <CardTitle className="font-display text-3xl tabular-nums">
                  {idr(cashflowQuery.data.summary.closingBalance)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-primary-foreground/85">
                  Periode {formatDate(cashflowQuery.data.period.startDate)} –{" "}
                  {formatDate(cashflowQuery.data.period.endDate)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center justify-between">
                  <span>Kewajiban Payroll Belum Dibayar</span>
                  <Coins className="size-4 text-muted-foreground" />
                </CardDescription>
                <CardTitle className="font-display text-2xl tabular-nums">
                  {idr(cashflowQuery.data.summary.unpaidPayroll)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  {cashflowQuery.data.summary.unpaidPayrollCount} detail payroll
                  berstatus UNPAID
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Pengeluaran per Kategori
                </CardTitle>
                <CardDescription>
                  Agregasi pengeluaran pada periode terpilih (dihitung di tampilan).
                </CardDescription>
              </CardHeader>
              <CardContent>
                {expenseByCategory.length === 0 ? (
                  <PageEmpty title="Belum ada pengeluaran pada periode ini" />
                ) : (
                  <ChartContainer config={categoryChartConfig} className="h-64 w-full">
                    <BarChart data={expenseByCategory}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} />
                      <YAxis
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
                            formatter={(val) => (
                              <span className="font-mono font-medium tabular-nums">
                                {idr(Number(val))}
                              </span>
                            )}
                          />
                        }
                      />
                      <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                        {expenseByCategory.map((entry) => (
                          <Cell key={entry.category} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tren Arus Kas</CardTitle>
                <CardDescription>
                  Penerimaan dan pengeluaran berdasarkan tanggal transaksi periode.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {cashflowTrend.length === 0 ? (
                  <PageEmpty title="Belum ada transaksi arus kas pada periode ini" />
                ) : (
                  <ChartContainer config={cashflowTrendConfig} className="h-64 w-full">
                    <BarChart data={cashflowTrend}>
                      <CartesianGrid vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} />
                      <YAxis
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
                            formatter={(val) => (
                              <span className="font-mono font-medium tabular-nums">
                                {idr(Number(val))}
                              </span>
                            )}
                          />
                        }
                      />
                      <ChartLegend content={<ChartLegendContent />} />
                      <Bar
                        dataKey="cashIn"
                        fill="var(--color-cashIn)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="cashOut"
                        fill="var(--color-cashOut)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ChartContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Lists */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">Kehadiran Terbaru</CardTitle>
                  <CardDescription>5 catatan presensi terakhir proyek</CardDescription>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/attendance">Lihat Semua</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {recentAttendance.length === 0 ? (
                  <PageEmpty title="Belum ada catatan kehadiran" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tanggal</TableHead>
                          <TableHead>Pekerja</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Lembur</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recentAttendance.map((a) => (
                          <TableRow key={a.id}>
                            <TableCell className="whitespace-nowrap">
                              {formatDate(a.date)}
                            </TableCell>
                            <TableCell className="font-medium">
                              {a.worker?.name ?? a.workerId}
                            </TableCell>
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
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle className="text-base">Pengeluaran Terbaru</CardTitle>
                  <CardDescription>5 pengeluaran terakhir proyek</CardDescription>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link href="/dashboard/daily-reports">Laporan Harian</Link>
                </Button>
              </CardHeader>
              <CardContent>
                {recentExpenses.length === 0 ? (
                  <PageEmpty title="Belum ada catatan pengeluaran" />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tanggal</TableHead>
                          <TableHead>Kategori</TableHead>
                          <TableHead>Deskripsi</TableHead>
                          <TableHead className="text-right">Nominal</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {recentExpenses.map((e) => (
                          <TableRow key={e.id}>
                            <TableCell className="whitespace-nowrap">
                              {formatDate(e.date)}
                            </TableCell>
                            <TableCell>
                              <ExpenseCategoryBadge category={e.category} />
                            </TableCell>
                            <TableCell className="max-w-44 truncate">
                              {e.description}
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
      ) : null}
    </div>
  );
}
