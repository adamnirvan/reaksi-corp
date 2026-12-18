"use client";

import { useMemo, useState } from "react";
import Decimal from "decimal.js";
import { Pencil, Plus, Receipt, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  ExpenseCategoryBadge,
  PageEmpty,
  PageError,
  PageLoading,
} from "@/components/page-states";
import type { ExpenseItem } from "@/features/expenses/api";
import {
  CreateExpensesDialog,
  EditExpenseDialog,
  ExpenseDetailSheet,
} from "@/features/expenses/expense-dialogs";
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

const EXPENSE_CATEGORIES = Object.keys(
  EXPENSE_CATEGORY_LABELS,
) as ExpenseCategory[];

export default function ExpensesPage() {
  const projectsQuery = useProjects();

  const [projectId, setProjectId] = useState("");
  const effectiveProjectId = projectId || projectsQuery.data?.[0]?.id || "";

  const [categoryFilter, setCategoryFilter] = useState<"ALL" | ExpenseCategory>(
    "ALL",
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);

  const expensesQuery = useExpenses(
    effectiveProjectId ? { projectId: effectiveProjectId } : undefined,
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (expensesQuery.data ?? [])
      .filter((item) => {
        if (categoryFilter !== "ALL" && item.category !== categoryFilter) {
          return false;
        }
        const d = item.date.slice(0, 10);
        if (startDate && d < startDate) return false;
        if (endDate && d > endDate) return false;
        if (q) {
          const matchDesc = item.description.toLowerCase().includes(q);
          const matchRef = (item.referenceNumber ?? "")
            .toLowerCase()
            .includes(q);
          if (!matchDesc && !matchRef) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [expensesQuery.data, categoryFilter, startDate, endDate, search]);

  const totalDisplayed = useMemo(() => {
    return filtered.reduce(
      (acc, item) => acc.plus(new Decimal(item.amount || "0")),
      new Decimal(0),
    );
  }, [filtered]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Pengeluaran
          </h1>
          <p className="text-sm text-muted-foreground">
            Catat dan pantau biaya material, operasional, transportasi, konsumsi,
            dan perawatan proyek.
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          disabled={!effectiveProjectId}
        >
          <Plus className="mr-1.5 size-4" />
          Catat Pengeluaran
        </Button>
      </div>

      {/* Filter Card */}
      <Card>
        <CardContent className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="grid gap-1">
            <Label htmlFor="exp-filter-project" className="text-xs">
              Proyek
            </Label>
            <Select value={effectiveProjectId} onValueChange={setProjectId}>
              <SelectTrigger id="exp-filter-project" className="w-full">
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
            <Label htmlFor="exp-filter-cat" className="text-xs">
              Kategori
            </Label>
            <Select
              value={categoryFilter}
              onValueChange={(v) =>
                setCategoryFilter(v as "ALL" | ExpenseCategory)
              }
            >
              <SelectTrigger id="exp-filter-cat" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua kategori</SelectItem>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>
                    {EXPENSE_CATEGORY_LABELS[cat]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1">
            <Label htmlFor="exp-filter-start" className="text-xs">
              Dari Tanggal
            </Label>
            <DatePicker
              id="exp-filter-start"
              className="w-full"
              value={startDate ? parseCalendarDate(startDate) : undefined}
              onChange={(d) => setStartDate(toDateParam(d))}
              placeholder="Semua tanggal"
            />
          </div>

          <div className="grid gap-1">
            <Label htmlFor="exp-filter-end" className="text-xs">
              Sampai Tanggal
            </Label>
            <div className="flex gap-1.5">
              <DatePicker
                id="exp-filter-end"
                className="flex-1"
                value={endDate ? parseCalendarDate(endDate) : undefined}
                onChange={(d) => setEndDate(toDateParam(d))}
                placeholder="Semua tanggal"
              />
              {(startDate || endDate) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStartDate("");
                    setEndDate("");
                  }}
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-1">
            <Label htmlFor="exp-filter-search" className="text-xs">
              Cari Deskripsi / Referensi
            </Label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="exp-filter-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari…"
                className="pl-8"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {projectsQuery.isLoading ||
      (effectiveProjectId && expensesQuery.isLoading) ? (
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
        <PageEmpty
          title="Belum ada proyek tersedia"
          description="Buat proyek terlebih dahulu sebelum mencatat pengeluaran."
        />
      ) : expensesQuery.isError ? (
        <PageError
          message={
            expensesQuery.error instanceof Error
              ? expensesQuery.error.message
              : undefined
          }
          onRetry={() => expensesQuery.refetch()}
        />
      ) : (
        <>
          <Card className="border-orange/40">
            <CardHeader className="pb-2">
              <CardDescription className="flex items-center gap-1.5">
                <Receipt className="size-4" />
                Total tampilan (hasil filter)
              </CardDescription>
              <CardTitle className="font-display text-2xl tabular-nums">
                {idr(totalDisplayed)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                {filtered.length} transaksi ditampilkan • dihitung di tampilan
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Daftar Pengeluaran</CardTitle>
              <CardDescription>
                Klik baris untuk melihat detail pencatatan pengeluaran.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filtered.length === 0 ? (
                <PageEmpty
                  title="Belum ada pengeluaran yang sesuai"
                  description={
                    expensesQuery.data && expensesQuery.data.length > 0
                      ? "Ubah filter kategori, tanggal, atau kata kunci pencarian."
                      : "Catat pengeluaran pertama untuk proyek ini."
                  }
                  action={
                    <Button onClick={() => setCreateOpen(true)}>
                      <Plus className="mr-1.5 size-4" />
                      Catat Pengeluaran
                    </Button>
                  }
                />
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
                        <TableHead>Pencatat</TableHead>
                        <TableHead className="text-right">Aksi</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filtered.map((item) => (
                        <TableRow
                          key={item.id}
                          className="cursor-pointer"
                          onClick={() => setDetailId(item.id)}
                        >
                          <TableCell className="whitespace-nowrap">
                            {formatDate(item.date)}
                          </TableCell>
                          <TableCell>
                            <ExpenseCategoryBadge category={item.category} />
                          </TableCell>
                          <TableCell className="font-medium">
                            {item.description}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.referenceNumber || "-"}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">
                            {idr(item.amount)}
                          </TableCell>
                          <TableCell
                            className="font-mono text-xs text-muted-foreground"
                            title={item.createdById}
                          >
                            {item.createdById.slice(0, 8)}…
                          </TableCell>
                          <TableCell
                            className="text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingExpense(item)}
                            >
                              <Pencil className="mr-1 size-3.5" />
                              Ubah
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <CreateExpensesDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        projects={projectsQuery.data ?? []}
        defaultProjectId={effectiveProjectId}
      />

      <EditExpenseDialog
        open={Boolean(editingExpense)}
        onOpenChange={(open) => {
          if (!open) setEditingExpense(null);
        }}
        expense={editingExpense}
      />

      <ExpenseDetailSheet
        expenseId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(exp) => setEditingExpense(exp)}
      />
    </div>
  );
}
