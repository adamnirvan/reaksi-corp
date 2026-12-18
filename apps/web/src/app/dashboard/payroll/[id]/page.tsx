"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Users } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PageEmpty,
  PageError,
  PageLoading,
  PayrollStatusBadge,
} from "@/components/page-states";
import { useUser } from "@/features/auth/user-context";
import {
  canManagePayroll,
  type PayrollDetailItem,
} from "@/features/payroll/api";
import {
  useMarkPayrollDetailPaid,
  usePayroll,
} from "@/features/payroll/hooks";
import { formatDate, idr } from "@/lib/format";

function PayrollDetailContent() {
  const params = useParams<{ id: string }>();
  const payrollId = params.id;
  const user = useUser();
  const canManage = canManagePayroll(user?.role);

  const payrollQuery = usePayroll(payrollId);
  const markPaidMutation = useMarkPayrollDetailPaid();

  const [confirmDetail, setConfirmDetail] = useState<PayrollDetailItem | null>(
    null,
  );

  if (payrollQuery.isLoading) {
    return <PageLoading rows={6} />;
  }

  if (payrollQuery.isError || !payrollQuery.data) {
    return (
      <div className="grid gap-4">
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link href="/dashboard/payroll">
            <ArrowLeft className="mr-1.5 size-4" />
            Kembali ke Daftar Payroll
          </Link>
        </Button>
        <PageError
          message={
            payrollQuery.error instanceof Error
              ? payrollQuery.error.message
              : "Payroll tidak ditemukan"
          }
          onRetry={() => payrollQuery.refetch()}
        />
      </div>
    );
  }

  const payroll = payrollQuery.data;
  const totalWorkers = payroll.details.length;
  const paidCount = payroll.details.filter((d) => d.status === "PAID").length;
  const unpaidCount = totalWorkers - paidCount;

  async function handleConfirmPay() {
    if (!confirmDetail) return;
    try {
      await markPaidMutation.mutateAsync({
        payrollId: payroll.id,
        detailId: confirmDetail.id,
      });
      setConfirmDetail(null);
    } catch {
      // Ditangani oleh onError toast pada useMarkPayrollDetailPaid
    }
  }

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-1">
          <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit">
            <Link href="/dashboard/payroll">
              <ArrowLeft className="mr-1.5 size-4" />
              Kembali ke Payroll
            </Link>
          </Button>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            {payroll.project?.name ?? "Detail Payroll"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Periode {formatDate(payroll.startDate)} –{" "}
            {formatDate(payroll.endDate)} • Dibuat pada{" "}
            {formatDate(payroll.createdAt, "dd MMM yyyy, HH:mm")} • Pembuat:{" "}
            <span className="font-mono text-xs">{payroll.createdById}</span>
          </p>
        </div>
      </div>

      {/* Ringkasan tanpa penjumlahan uang di UI */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Users className="size-4 text-primary" />
              Jumlah Pekerja
            </CardDescription>
            <CardTitle className="font-display text-2xl tabular-nums">
              {totalWorkers}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <CheckCircle2 className="size-4 text-primary" />
              Sudah Lunas
            </CardDescription>
            <CardTitle className="font-display text-2xl text-primary tabular-nums">
              {paidCount}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-orange/40">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Clock className="size-4 text-foreground" />
              Belum Lunas
            </CardDescription>
            <CardTitle className="font-display text-2xl tabular-nums">
              {unpaidCount}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Rincian Pembayaran Pekerja</CardTitle>
          <CardDescription>
            Perhitungan hari kerja, upah, lembur, dan total berasal dari
            backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {payroll.details.length === 0 ? (
            <PageEmpty title="Belum ada detail pekerja pada payroll ini" />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Pekerja</TableHead>
                    <TableHead className="text-right">Hari Kerja</TableHead>
                    <TableHead className="text-right">Upah</TableHead>
                    <TableHead className="text-right">Lembur</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Tanggal Bayar</TableHead>
                    {canManage && <TableHead className="text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payroll.details.map((detail) => {
                    const isPaid = detail.status === "PAID";
                    return (
                      <TableRow key={detail.id}>
                        <TableCell>
                          <div className="grid">
                            <span className="font-medium">
                              {detail.worker?.name ?? detail.workerId}
                            </span>
                            {detail.worker?.phone && (
                              <span className="text-xs text-muted-foreground">
                                {detail.worker.phone}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {detail.totalWorkDays} hari
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {idr(detail.totalWage)}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {idr(detail.totalOvertime)}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">
                          {idr(detail.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <PayrollStatusBadge status={detail.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {detail.paidAt
                            ? formatDate(detail.paidAt, "dd MMM yyyy, HH:mm")
                            : "-"}
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              disabled={isPaid || markPaidMutation.isPending}
                              onClick={() => setConfirmDetail(detail)}
                            >
                              {isPaid ? "Lunas" : "Tandai Lunas"}
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(confirmDetail)}
        onOpenChange={(open) => {
          if (!open) setConfirmDetail(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Pembayaran Lunas</AlertDialogTitle>
            <AlertDialogDescription>
              Pembayaran ini tidak dapat dibatalkan dari aplikasi. Pastikan
              pembayaran kepada{" "}
              <strong>
                {confirmDetail?.worker?.name ?? confirmDetail?.workerId}
              </strong>{" "}
              sebesar{" "}
              <strong>{idr(confirmDetail?.totalAmount)}</strong> sudah
              dilakukan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={markPaidMutation.isPending}>
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={markPaidMutation.isPending}
              onClick={(e) => {
                e.preventDefault();
                handleConfirmPay();
              }}
            >
              {markPaidMutation.isPending ? "Memproses…" : "Ya, Tandai Lunas"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function PayrollDetailPage() {
  return (
    <Suspense fallback={<PageLoading rows={6} />}>
      <PayrollDetailContent />
    </Suspense>
  );
}
