"use client";

import type { ReactNode } from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ATTENDANCE_STATUS_LABELS,
  EXPENSE_CATEGORY_LABELS,
  PAYROLL_STATUS_LABELS,
  type AttendanceStatus,
  type ExpenseCategory,
  type PayrollStatus,
} from "@/lib/format";

export function PageLoading({ rows = 5 }: { rows?: number }) {
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full rounded-xl" />
        ))}
      </div>
      <Card>
        <CardContent className="grid gap-3 pt-4">
          {Array.from({ length: rows }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-md" />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function PageError({
  title = "Gagal memuat data",
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <Alert variant="destructive">
      <AlertCircle className="size-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {message || "Terjadi kesalahan saat mengambil data dari server."}
      </AlertDescription>
      {onRetry && (
        <AlertAction>
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="mr-1.5 size-3.5" />
            Coba lagi
          </Button>
        </AlertAction>
      )}
    </Alert>
  );
}

export function PageEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
          <Inbox className="size-6" />
        </div>
        <div className="grid gap-1">
          <p className="font-medium">{title}</p>
          {description && (
            <p className="max-w-md text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </CardContent>
    </Card>
  );
}

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  const label = ATTENDANCE_STATUS_LABELS[status] ?? status;
  if (status === "PRESENT") {
    return (
      <Badge className="bg-primary text-primary-foreground">
        {label}
      </Badge>
    );
  }
  if (status === "ABSENT") {
    return <Badge variant="destructive">{label}</Badge>;
  }
  if (status === "SICK") {
    return (
      <Badge className="bg-orange text-orange-foreground">
        {label}
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="bg-muted text-muted-foreground">
      {label}
    </Badge>
  );
}

const EXPENSE_CATEGORY_CLASSES: Record<ExpenseCategory, string> = {
  MATERIAL: "bg-primary text-primary-foreground",
  OPERATIONAL:
    "bg-secondary text-secondary-foreground border border-primary/25",
  TRANSPORTATION: "bg-orange-soft text-orange-foreground dark:text-amber-200",
  CONSUMPTION: "bg-muted text-muted-foreground",
  MAINTENANCE: "bg-orange text-orange-foreground",
  OTHER: "bg-muted text-muted-foreground",
};

export function ExpenseCategoryBadge({ category }: { category: ExpenseCategory }) {
  const label = EXPENSE_CATEGORY_LABELS[category] ?? category;
  const cls = EXPENSE_CATEGORY_CLASSES[category] ?? "bg-muted text-muted-foreground";
  return <Badge className={cls}>{label}</Badge>;
}

export function PayrollStatusBadge({ status }: { status: PayrollStatus }) {
  const label = PAYROLL_STATUS_LABELS[status] ?? status;
  if (status === "PAID") {
    return (
      <Badge className="bg-primary text-primary-foreground">{label}</Badge>
    );
  }
  return (
    <Badge className="bg-orange text-orange-foreground">{label}</Badge>
  );
}
