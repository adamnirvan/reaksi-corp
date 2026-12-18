import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import {
  AttendanceStatus,
  ProjectStatus,
} from '../generated/prisma/enums.js';

import { CreateDailyReportDto } from './dto/create-daily-report.dto.js';
import { DailyReportCompletenessService } from './daily-report-completeness.service.js';
import {
  DailyReportDetailQueryDto,
  DailyReportInsightDto,
  DailyReportTrendQueryDto,
} from './dto/daily-report-query.dto.js';

interface AuthUser {
  sub: string;
  role: string;
}

function parseIsoDate(value: string, field = 'date'): Date {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${field} tidak valid`);
  }

  return date;
}

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

@Injectable()
export class DailyReportsService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly completeness?: DailyReportCompletenessService) {}

  async create(dto: CreateDailyReportDto, user: AuthUser) {
    const attendances = dto.attendances ?? [];
    const expenses = dto.expenses ?? [];

    // Minimal harus ada presensi atau pengeluaran.
    if (attendances.length === 0 && expenses.length === 0) {
      throw new BadRequestException(
        'Laporan harus memiliki minimal satu presensi atau pengeluaran',
      );
    }

    const date = new Date(`${dto.date}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dto.date
    ) {
      throw new BadRequestException('Tanggal laporan tidak valid');
    }

    // Pastikan proyek tersedia dan user memiliki akses.
    const project = await this.prisma.project.findFirst({
      where: {
        id: dto.projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: { id: true, status: true },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    if (project.status === ProjectStatus.COMPLETED) {
      throw new BadRequestException(
        'Proyek sudah selesai (COMPLETED). Laporan harian baru tidak dapat ditambahkan.',
      );
    }

    // Validasi duplikasi pekerja dalam satu request.
    const workerIds = attendances.map((item) => item.workerId);

    if (new Set(workerIds).size !== workerIds.length) {
      throw new BadRequestException(
        'Pekerja yang sama tidak boleh dimasukkan dua kali',
      );
    }

    // Validasi presensi dan nominal upah.
    for (const record of attendances) {
      const values = [
        record.dailyWage,
        record.overtimeHours,
        record.overtimeAmount,
      ];

      if (
        values.some(
          (value) =>
            !Number.isFinite(Number(value)) ||
            Number(value) < 0,
        )
      ) {
        throw new BadRequestException(
          'Nominal upah dan lembur tidak boleh negatif',
        );
      }

      if (
        record.status !== AttendanceStatus.PRESENT &&
        values.some((value) => Number(value) !== 0)
      ) {
        throw new BadRequestException(
          'Pekerja yang tidak hadir tidak boleh memiliki upah atau lembur',
        );
      }
    }

    // Validasi nominal pengeluaran.
    for (const record of expenses) {
      const amount = Number(record.amount);

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new BadRequestException(
          'Nominal pengeluaran harus lebih besar dari nol',
        );
      }
    }

    // Pastikan semua pekerja tersedia dan aktif.
    if (workerIds.length > 0) {
      const workers = await this.prisma.worker.findMany({
        where: {
          id: { in: workerIds },
          isActive: true,
        },
        select: { id: true },
      });

      if (workers.length !== workerIds.length) {
        throw new BadRequestException(
          'Terdapat pekerja yang tidak ditemukan atau sudah tidak aktif',
        );
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        // Simpan seluruh presensi.
        if (attendances.length > 0) {
          await tx.attendance.createMany({
            data: attendances.map((record) => ({
              date,
              projectId: dto.projectId,
              workerId: record.workerId,
              status: record.status,
              jobTitle: record.jobTitle,
              dailyWage: record.dailyWage,
              overtimeHours: record.overtimeHours,
              overtimeAmount: record.overtimeAmount,
              createdById: user.sub,
            })),
          });
          await this.completeness?.invalidate(tx, dto.projectId, date, 'attendance');
        }

        // Simpan seluruh pengeluaran.
        if (expenses.length > 0) {
          await tx.expense.createMany({
            data: expenses.map((record) => ({
              date,
              projectId: dto.projectId,
              category: record.category,
              description: record.description,
              amount: record.amount,
              createdById: user.sub,
            })),
          });
          await this.completeness?.invalidate(tx, dto.projectId, date, 'expenses');
        }
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Sebagian pekerja sudah memiliki presensi pada proyek dan tanggal tersebut',
        );
      }

      throw error;
    }

    // Hitung ringkasan berdasarkan data yang dikirim.
    const totalWages = attendances.reduce(
      (sum, item) => sum + Number(item.dailyWage),
      0,
    );

    const totalOvertime = attendances.reduce(
      (sum, item) => sum + Number(item.overtimeAmount),
      0,
    );

    const totalExpenseAmount = expenses.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );

    return {
      message: 'Laporan harian berhasil disimpan',
      projectId: dto.projectId,
      date: dto.date,
      summary: {
        totalWorkers: attendances.length,
        totalExpenses: expenses.length,
        totalWages: Number(totalWages.toFixed(2)),
        totalOvertime: Number(totalOvertime.toFixed(2)),
        totalExpenseAmount: Number(
          totalExpenseAmount.toFixed(2),
        ),
      },
    };
  }

  async getTrend(query: DailyReportTrendQueryDto, user: AuthUser) {
    const project = await this.prisma.project.findFirst({
      where: {
        id: query.projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        initialCapital: true,
        contractValue: true,
      },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    const todayStr = toIsoDate(new Date());
    const defaultEnd = parseIsoDate(todayStr, 'endDate');
    const endDate = query.endDate
      ? parseIsoDate(query.endDate, 'endDate')
      : defaultEnd;
    const startDate = query.startDate
      ? parseIsoDate(query.startDate, 'startDate')
      : addDays(endDate, -6);

    if (startDate > endDate) {
      throw new BadRequestException(
        'startDate tidak boleh melewati endDate',
      );
    }

    const endExclusive = addDays(endDate, 1);

    const [
      periodAttendances,
      periodExpenses,
      allAttendances,
      allExpenses,
      allPayments,
    ] = await Promise.all([
      this.prisma.attendance.findMany({
        where: {
          projectId: project.id,
          date: { gte: startDate, lt: endExclusive },
        },
        select: {
          date: true,
          status: true,
          dailyWage: true,
          overtimeAmount: true,
        },
      }),
      this.prisma.expense.findMany({
        where: {
          projectId: project.id,
          date: { gte: startDate, lt: endExclusive },
        },
        select: {
          date: true,
          amount: true,
        },
      }),
      this.prisma.attendance.findMany({
        where: { projectId: project.id },
        select: { dailyWage: true, overtimeAmount: true },
      }),
      this.prisma.expense.findMany({
        where: { projectId: project.id },
        select: { amount: true },
      }),
      this.prisma.projectPayment.findMany({
        where: { projectId: project.id },
        select: { amount: true },
      }),
    ]);

    const dayMap = new Map<
      string,
      {
        date: string;
        presentCount: number;
        totalWorkers: number;
        totalWages: number;
        totalExpenses: number;
        expenseCount: number;
      }
    >();

    for (
      let cursor = new Date(startDate);
      cursor < endExclusive;
      cursor = addDays(cursor, 1)
    ) {
      const key = toIsoDate(cursor);
      dayMap.set(key, {
        date: key,
        presentCount: 0,
        totalWorkers: 0,
        totalWages: 0,
        totalExpenses: 0,
        expenseCount: 0,
      });
    }

    for (const item of periodAttendances) {
      const key = toIsoDate(item.date);
      const bucket = dayMap.get(key);
      if (!bucket) continue;
      bucket.totalWorkers += 1;
      if (item.status === AttendanceStatus.PRESENT) {
        bucket.presentCount += 1;
      }
      bucket.totalWages +=
        Number(item.dailyWage) + Number(item.overtimeAmount);
    }

    for (const item of periodExpenses) {
      const key = toIsoDate(item.date);
      const bucket = dayMap.get(key);
      if (!bucket) continue;
      bucket.expenseCount += 1;
      bucket.totalExpenses += Number(item.amount);
    }

    const days = Array.from(dayMap.values()).map((day) => ({
      ...day,
      totalWages: Number(day.totalWages.toFixed(2)),
      totalExpenses: Number(day.totalExpenses.toFixed(2)),
      totalSpending: Number(
        (day.totalWages + day.totalExpenses).toFixed(2),
      ),
      hasReport: day.totalWorkers > 0 || day.expenseCount > 0,
    }));

    const initialCapital = Number(project.initialCapital);
    const totalWagesAllTime = allAttendances.reduce(
      (sum, item) =>
        sum + Number(item.dailyWage) + Number(item.overtimeAmount),
      0,
    );
    const totalExpensesAllTime = allExpenses.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );
    const totalIncomeAllTime = allPayments.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );
    const totalSpentAllTime = totalWagesAllTime + totalExpensesAllTime;
    const remainingCapital = initialCapital - totalSpentAllTime;

    return {
      projectId: project.id,
      projectName: project.name,
      period: {
        startDate: toIsoDate(startDate),
        endDate: toIsoDate(endDate),
      },
      capital: {
        initialCapital: Number(initialCapital.toFixed(2)),
        totalIncomeAllTime: Number(totalIncomeAllTime.toFixed(2)),
        totalWagesAllTime: Number(totalWagesAllTime.toFixed(2)),
        totalExpensesAllTime: Number(totalExpensesAllTime.toFixed(2)),
        totalSpentAllTime: Number(totalSpentAllTime.toFixed(2)),
        remainingCapital: Number(remainingCapital.toFixed(2)),
      },
      days,
    };
  }

  async getDetail(query: DailyReportDetailQueryDto, user: AuthUser) {
    const date = parseIsoDate(query.date, 'date');

    const project = await this.prisma.project.findFirst({
      where: {
        id: query.projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: { id: true, name: true },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    const [attendances, expenses] = await Promise.all([
      this.prisma.attendance.findMany({
        where: { projectId: project.id, date },
        include: {
          worker: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.expense.findMany({
        where: { projectId: project.id, date },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    const totalWages = attendances.reduce(
      (sum, item) => sum + Number(item.dailyWage),
      0,
    );
    const totalOvertime = attendances.reduce(
      (sum, item) => sum + Number(item.overtimeAmount),
      0,
    );
    const totalExpenseAmount = expenses.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );

    return {
      projectId: project.id,
      projectName: project.name,
      date: query.date,
      attendances: attendances.map((item) => ({
        id: item.id,
        workerId: item.workerId,
        workerName: item.worker.name,
        status: item.status,
        jobTitle: item.jobTitle,
        dailyWage: item.dailyWage.toString(),
        overtimeHours: item.overtimeHours.toString(),
        overtimeAmount: item.overtimeAmount.toString(),
      })),
      expenses: expenses.map((item) => ({
        id: item.id,
        category: item.category,
        description: item.description,
        amount: item.amount.toString(),
        referenceNumber: item.referenceNumber,
      })),
      summary: {
        totalWorkers: attendances.length,
        presentCount: attendances.filter(
          (item) => item.status === AttendanceStatus.PRESENT,
        ).length,
        totalWages: Number(totalWages.toFixed(2)),
        totalOvertime: Number(totalOvertime.toFixed(2)),
        totalExpenseAmount: Number(totalExpenseAmount.toFixed(2)),
        totalSpending: Number(
          (totalWages + totalOvertime + totalExpenseAmount).toFixed(2),
        ),
      },
    };
  }

  async generateInsights(dto: DailyReportInsightDto, user: AuthUser) {
    const startDate = parseIsoDate(dto.startDate, 'startDate');
    const endDate = parseIsoDate(dto.endDate, 'endDate');

    if (startDate > endDate) {
      throw new BadRequestException(
        'startDate tidak boleh melewati endDate',
      );
    }

    const project = await this.prisma.project.findFirst({
      where: {
        id: dto.projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: {
        id: true,
        name: true,
        status: true,
        startDate: true,
        endDate: true,
        initialCapital: true,
      },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    if (project.status !== ProjectStatus.ACTIVE) {
      throw new BadRequestException(
        `Analisis AI hanya tersedia untuk proyek berstatus ACTIVE (status saat ini: ${project.status})`,
      );
    }

    const endExclusive = addDays(endDate, 1);
    const periodDayCount = Math.max(
      1,
      Math.round(
        (endDate.getTime() - startDate.getTime()) / 86_400_000,
      ) + 1,
    );
    const prevEndExclusive = new Date(startDate);
    const prevStart = addDays(startDate, -periodDayCount);

    const [
      periodAttendances,
      periodExpenses,
      prevAttendances,
      prevExpenses,
      toDateAttendances,
      toDateExpenses,
    ] = await Promise.all([
      this.prisma.attendance.findMany({
        where: {
          projectId: project.id,
          date: { gte: startDate, lt: endExclusive },
        },
        select: { dailyWage: true, overtimeAmount: true },
      }),
      this.prisma.expense.findMany({
        where: {
          projectId: project.id,
          date: { gte: startDate, lt: endExclusive },
        },
        select: { amount: true },
      }),
      this.prisma.attendance.findMany({
        where: {
          projectId: project.id,
          date: { gte: prevStart, lt: prevEndExclusive },
        },
        select: { dailyWage: true, overtimeAmount: true },
      }),
      this.prisma.expense.findMany({
        where: {
          projectId: project.id,
          date: { gte: prevStart, lt: prevEndExclusive },
        },
        select: { amount: true },
      }),
      this.prisma.attendance.findMany({
        where: {
          projectId: project.id,
          date: { lt: endExclusive },
        },
        select: { dailyWage: true, overtimeAmount: true },
      }),
      this.prisma.expense.findMany({
        where: {
          projectId: project.id,
          date: { lt: endExclusive },
        },
        select: { amount: true },
      }),
    ]);

    const wage = Math.round(
      periodAttendances.reduce((s, i) => s + Number(i.dailyWage), 0),
    );
    const overtime = Math.round(
      periodAttendances.reduce(
        (s, i) => s + Number(i.overtimeAmount),
        0,
      ),
    );
    const material = Math.round(
      periodExpenses.reduce((s, i) => s + Number(i.amount), 0),
    );
    const total = wage + overtime + material;
    const dailyAverage = Math.round(total / periodDayCount);

    const previousPeriodTotal = Math.round(
      prevAttendances.reduce(
        (s, i) => s + Number(i.dailyWage) + Number(i.overtimeAmount),
        0,
      ) + prevExpenses.reduce((s, i) => s + Number(i.amount), 0),
    );

    const spentToDate = Math.round(
      toDateAttendances.reduce(
        (s, i) => s + Number(i.dailyWage) + Number(i.overtimeAmount),
        0,
      ) + toDateExpenses.reduce((s, i) => s + Number(i.amount), 0),
    );

    const initialCapital = Math.max(
      1,
      Math.round(Number(project.initialCapital)),
    );
    const remainingCash = initialCapital - spentToDate;

    const totalDays = Math.max(
      1,
      Math.round(
        (project.endDate.getTime() - project.startDate.getTime()) /
          86_400_000,
      ) + 1,
    );
    const rawDayIndex =
      Math.round(
        (endDate.getTime() - project.startDate.getTime()) / 86_400_000,
      ) + 1;
    const dayIndex = Math.min(totalDays, Math.max(1, rawDayIndex));

    const projectedTotal = (spentToDate / dayIndex) * totalDays;
    const ratio = Number((projectedTotal / initialCapital).toFixed(2));
    const status: 'AMAN' | 'WASPADA' | 'BAHAYA' =
      ratio < 0.9 ? 'AMAN' : ratio <= 1.0 ? 'WASPADA' : 'BAHAYA';

    const remainingDays = Math.max(0, totalDays - dayIndex);
    const safeDailyLimit =
      remainingDays > 0 ? Math.round(remainingCash / remainingDays) : null;

    const warningCodes: string[] = [];
    if (remainingCash <= 0) {
      warningCodes.push('CASH_DEPLETED');
    }
    if (ratio > 1.0) {
      warningCodes.push('PROJECTED_OVERBUDGET');
    } else if (ratio >= 0.9) {
      warningCodes.push('NEAR_BUDGET_LIMIT');
    }
    if (safeDailyLimit !== null && dailyAverage > safeDailyLimit) {
      warningCodes.push('DAILY_ABOVE_SAFE_LIMIT');
    }

    const aiPayload = {
      projectId: project.id,
      projectName: project.name,
      periodStart: dto.startDate,
      periodEnd: dto.endDate,
      totalDays,
      dayIndex,
      initialCapital,
      spentToDate,
      remainingCash,
      period: {
        wage,
        overtime,
        material,
        total,
        dailyAverage,
      },
      previousPeriodTotal:
        prevAttendances.length > 0 || prevExpenses.length > 0
          ? previousPeriodTotal
          : null,
      analysis: {
        ratio,
        status,
        safeDailyLimit,
        warningCodes,
        modelScore: null,
      },
    };

    const aiBaseUrl =
      process.env.AI_SERVICE_URL ?? 'http://127.0.0.1:8010';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);
      const response = await fetch(`${aiBaseUrl}/v1/insights`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(aiPayload),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (response.ok) {
        const aiResult = await response.json();
        return {
          ...aiResult,
          metrics: aiPayload,
        };
      }
    } catch {
      // Fallback gracefully when AI service is unavailable
    }

    const periodSummary = `Pada periode ${dto.startDate} hingga ${dto.endDate}, proyek ${project.name} mencatat total pengeluaran ${formatRupiah(total)} (upah ${formatRupiah(wage)}, lembur ${formatRupiah(overtime)}, pengeluaran operasional/material ${formatRupiah(material)}) dengan rata-rata ${formatRupiah(dailyAverage)} per hari.`;
    const currentCondition = `Total pengeluaran kumulatif hingga akhir periode mencapai ${formatRupiah(spentToDate)} dari modal awal ${formatRupiah(initialCapital)}, sehingga sisa modal sebesar ${formatRupiah(remainingCash)} dengan status ${status}.`;
    const safeLimit =
      safeDailyLimit !== null
        ? `Batas aman pengeluaran harian untuk ${remainingDays} hari tersisa adalah ${formatRupiah(safeDailyLimit)} per hari.`
        : `Periode proyek telah mencapai hari terakhir dari rencana ${totalDays} hari.`;
    const recommendations = [
      status === 'BAHAYA'
        ? 'Segera evaluasi pos pengeluaran material dan lembur agar tidak melampaui modal awal.'
        : status === 'WASPADA'
          ? 'Pantau pengeluaran harian lebih ketat karena proyeksi mendekati batas modal awal.'
          : 'Pertahankan ritme pengeluaran harian agar tetap berada di bawah batas aman.',
      'Pastikan seluruh catatan presensi dan pengeluaran harian dari supervisor terinput tepat waktu.',
    ];

    return {
      source: 'FALLBACK',
      sections: {
        periodSummary,
        currentCondition,
        safeLimit,
        recommendations,
      },
      text: [
        periodSummary,
        currentCondition,
        safeLimit,
        `Saran:\n${recommendations.map((r) => `• ${r}`).join('\n')}`,
      ].join('\n\n'),
      model: null,
      metrics: aiPayload,
    };
  }
}
