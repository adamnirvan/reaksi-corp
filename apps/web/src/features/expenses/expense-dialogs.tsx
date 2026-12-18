"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { AlertTriangle, Info, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/date-picker";
import { ExpenseCategoryBadge, PageError } from "@/components/page-states";
import type { ExpenseItem } from "@/features/expenses/api";
import {
  useCreateDailyExpenses,
  useExpense,
  useUpdateExpense,
} from "@/features/expenses/hooks";
import type { Project } from "@/features/projects/api";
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

const expenseCategoryEnum = z.enum([
  "MATERIAL",
  "OPERATIONAL",
  "TRANSPORTATION",
  "CONSUMPTION",
  "MAINTENANCE",
  "OTHER",
]);

const amountSchema = z
  .string()
  .trim()
  .refine(
    (v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0,
    "Nominal harus berupa angka lebih dari 0",
  );

const createExpensesSchema = z.object({
  projectId: z.string().min(1, "Proyek wajib dipilih"),
  date: z.string().min(1, "Tanggal wajib diisi"),
  records: z
    .array(
      z.object({
        category: expenseCategoryEnum,
        description: z.string().trim().min(2, "Deskripsi minimal 2 karakter"),
        amount: amountSchema,
      }),
    )
    .min(1, "Minimal 1 baris pengeluaran"),
});

type CreateExpensesValues = z.infer<typeof createExpensesSchema>;

const editExpenseSchema = z.object({
  category: expenseCategoryEnum,
  description: z.string().trim().min(2, "Deskripsi minimal 2 karakter"),
  amount: amountSchema,
});

type EditExpenseValues = z.infer<typeof editExpenseSchema>;

export function CreateExpensesDialog({
  open,
  onOpenChange,
  projects,
  defaultProjectId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: Project[];
  defaultProjectId: string;
}) {
  const createMutation = useCreateDailyExpenses();
  const todayStr = toDateParam(new Date());

  const form = useForm<CreateExpensesValues>({
    resolver: zodResolver(createExpensesSchema),
    defaultValues: {
      projectId: defaultProjectId,
      date: todayStr,
      records: [{ category: "MATERIAL", description: "", amount: "" }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "records",
  });

  useEffect(() => {
    if (open && defaultProjectId && !form.getValues("projectId")) {
      form.setValue("projectId", defaultProjectId);
    }
  }, [open, defaultProjectId, form]);

  async function onSubmit(values: CreateExpensesValues) {
    try {
      await createMutation.mutateAsync({
        projectId: values.projectId,
        date: values.date,
        records: values.records.map((r) => ({
          category: r.category,
          description: r.description.trim(),
          amount: r.amount.trim(),
        })),
      });
      form.reset({
        projectId: values.projectId,
        date: toDateParam(new Date()),
        records: [{ category: "MATERIAL", description: "", amount: "" }],
      });
      onOpenChange(false);
    } catch {
      // Ditangani oleh onError toast; form sengaja tidak dikosongkan
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Catat Pengeluaran</DialogTitle>
          <DialogDescription>
            Catat satu atau lebih pengeluaran proyek untuk tanggal terpilih.
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-orange/50 bg-orange-soft/50 text-foreground dark:bg-orange-soft/30">
          <Info className="size-4" />
          <AlertTitle>Catatan Pengeluaran</AlertTitle>
          <AlertDescription className="text-foreground/85">
            Upah pekerja dicatat lewat menu Payroll, bukan di sini. Jangan
            memasukkan upah sebagai pengeluaran lain agar tidak terhitung dua
            kali.
          </AlertDescription>
        </Alert>

        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="exp-create-project">Proyek</Label>
              <Controller
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="exp-create-project" className="w-full">
                      <SelectValue placeholder="Pilih proyek…" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map((p) => (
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

            <div className="grid gap-1.5">
              <Label htmlFor="exp-create-date">Tanggal Pengeluaran</Label>
              <Controller
                control={form.control}
                name="date"
                render={({ field }) => (
                  <DatePicker
                    id="exp-create-date"
                    value={field.value ? parseCalendarDate(field.value) : undefined}
                    onChange={(d) => field.onChange(toDateParam(d))}
                  />
                )}
              />
              {form.formState.errors.date && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.date.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label>Daftar Pengeluaran</Label>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() =>
                  append({ category: "MATERIAL", description: "", amount: "" })
                }
              >
                <Plus className="mr-1 size-3.5" />
                Tambah Baris
              </Button>
            </div>

            <div className="grid gap-3">
              {fields.map((fieldItem, idx) => {
                const rowErr = form.formState.errors.records?.[idx];
                return (
                  <div
                    key={fieldItem.id}
                    className="grid gap-2 rounded-lg border p-3"
                  >
                    <div className="grid gap-2 sm:grid-cols-[160px_1fr_150px_auto]">
                      <div className="grid gap-1">
                        <Label
                          htmlFor={`exp-cat-${idx}`}
                          className="text-xs text-muted-foreground"
                        >
                          Kategori
                        </Label>
                        <Controller
                          control={form.control}
                          name={`records.${idx}.category`}
                          render={({ field }) => (
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <SelectTrigger
                                id={`exp-cat-${idx}`}
                                className="w-full"
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {EXPENSE_CATEGORIES.map((cat) => (
                                  <SelectItem key={cat} value={cat}>
                                    {EXPENSE_CATEGORY_LABELS[cat]}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </div>

                      <div className="grid gap-1">
                        <Label
                          htmlFor={`exp-desc-${idx}`}
                          className="text-xs text-muted-foreground"
                        >
                          Deskripsi
                        </Label>
                        <Input
                          id={`exp-desc-${idx}`}
                          placeholder="Contoh: Pembelian tanah taman"
                          {...form.register(`records.${idx}.description`)}
                        />
                      </div>

                      <div className="grid gap-1">
                        <Label
                          htmlFor={`exp-amt-${idx}`}
                          className="text-xs text-muted-foreground"
                        >
                          Nominal (Rp)
                        </Label>
                        <Input
                          id={`exp-amt-${idx}`}
                          inputMode="numeric"
                          placeholder="500000"
                          {...form.register(`records.${idx}.amount`)}
                        />
                      </div>

                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus baris ${idx + 1}`}
                          onClick={() => remove(idx)}
                          disabled={fields.length <= 1}
                        >
                          <Trash2 className="size-4 text-muted-foreground" />
                        </Button>
                      </div>
                    </div>

                    {(rowErr?.description || rowErr?.amount) && (
                      <div className="flex flex-wrap gap-3 text-xs text-destructive">
                        {rowErr.description && (
                          <span>{rowErr.description.message}</span>
                        )}
                        {rowErr.amount && <span>{rowErr.amount.message}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending
                ? "Menyimpan…"
                : `Simpan Pengeluaran (${fields.length})`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditExpenseDialog({
  open,
  onOpenChange,
  expense,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: ExpenseItem | null;
}) {
  const updateMutation = useUpdateExpense();

  const form = useForm<EditExpenseValues>({
    resolver: zodResolver(editExpenseSchema),
    defaultValues: {
      category: "MATERIAL",
      description: "",
      amount: "",
    },
  });

  useEffect(() => {
    if (open && expense) {
      form.reset({
        category: expense.category,
        description: expense.description,
        amount: String(expense.amount),
      });
    }
  }, [open, expense, form]);

  async function onSubmit(values: EditExpenseValues) {
    if (!expense) return;
    try {
      await updateMutation.mutateAsync({
        id: expense.id,
        data: {
          category: values.category,
          description: values.description.trim(),
          amount: values.amount.trim(),
        },
      });
      onOpenChange(false);
    } catch {
      // Ditangani oleh onError toast pada useUpdateExpense
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Ubah Pengeluaran</DialogTitle>
          <DialogDescription>
            {expense ? `Tanggal ${formatDate(expense.date)}` : ""}
          </DialogDescription>
        </DialogHeader>

        <Alert className="border-orange/50 bg-orange-soft/50 text-foreground dark:bg-orange-soft/30">
          <AlertTriangle className="size-4" />
          <AlertDescription className="text-foreground/90">
            Perubahan ini memengaruhi arus kas proyek.
          </AlertDescription>
        </Alert>

        <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="edit-exp-cat">Kategori</Label>
            <Controller
              control={form.control}
              name="category"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="edit-exp-cat" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {EXPENSE_CATEGORY_LABELS[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="edit-exp-desc">Deskripsi</Label>
            <Input
              id="edit-exp-desc"
              {...form.register("description")}
            />
            {form.formState.errors.description && (
              <p className="text-xs text-destructive">
                {form.formState.errors.description.message}
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="edit-exp-amt">Nominal (Rp)</Label>
            <Input
              id="edit-exp-amt"
              inputMode="numeric"
              {...form.register("amount")}
            />
            {form.formState.errors.amount && (
              <p className="text-xs text-destructive">
                {form.formState.errors.amount.message}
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
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Menyimpan…" : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ExpenseDetailSheet({
  expenseId,
  onClose,
  onEdit,
}: {
  expenseId: string | null;
  onClose: () => void;
  onEdit: (expense: ExpenseItem) => void;
}) {
  const detailQuery = useExpense(expenseId ?? undefined);

  return (
    <Sheet
      open={Boolean(expenseId)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="flex flex-col">
        <SheetHeader>
          <SheetTitle>Detail Pengeluaran</SheetTitle>
          <SheetDescription>
            Informasi lengkap transaksi pengeluaran proyek.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-4">
          {detailQuery.isLoading ? (
            <div className="grid gap-3">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <PageError
              message={
                detailQuery.error instanceof Error
                  ? detailQuery.error.message
                  : undefined
              }
              onRetry={() => detailQuery.refetch()}
            />
          ) : detailQuery.data ? (
            <div className="grid gap-4 text-sm">
              <div className="rounded-lg border bg-muted/40 p-3.5">
                <p className="text-xs text-muted-foreground">Nominal</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums">
                  {idr(detailQuery.data.amount)}
                </p>
                <div className="mt-2">
                  <ExpenseCategoryBadge category={detailQuery.data.category} />
                </div>
              </div>

              <div className="grid gap-3">
                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">Proyek</span>
                  <span className="font-medium">
                    {detailQuery.data.project?.name ?? detailQuery.data.projectId}
                  </span>
                </div>

                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">Tanggal</span>
                  <span className="font-medium">
                    {formatDate(detailQuery.data.date)}
                  </span>
                </div>

                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">Deskripsi</span>
                  <span>{detailQuery.data.description}</span>
                </div>

                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    Nomor Referensi
                  </span>
                  <span className="font-mono text-xs">
                    {detailQuery.data.referenceNumber || "-"}
                  </span>
                </div>

                <Separator />

                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    ID Pencatat
                  </span>
                  <span className="font-mono text-xs break-all">
                    {detailQuery.data.createdById}
                  </span>
                </div>

                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">Dibuat pada</span>
                  <span>
                    {formatDate(detailQuery.data.createdAt, "dd MMM yyyy, HH:mm")}
                  </span>
                </div>

                <div className="grid gap-0.5">
                  <span className="text-xs text-muted-foreground">
                    Diperbarui pada
                  </span>
                  <span>
                    {formatDate(detailQuery.data.updatedAt, "dd MMM yyyy, HH:mm")}
                  </span>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {detailQuery.data && (
          <SheetFooter className="border-t">
            <Button
              type="button"
              onClick={() => {
                const exp = detailQuery.data;
                if (!exp) return;
                onClose();
                onEdit(exp);
              }}
            >
              <Pencil className="mr-1.5 size-4" />
              Ubah Pengeluaran
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
