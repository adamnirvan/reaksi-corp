import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { PayrollStatus } from '../generated/prisma/enums.js';

import { CashflowQueryDto } from './dto/cashflow-query.dto.js';

interface AuthUser {
  sub: string;
  role: string;
}

export interface CashflowTransaction {
  id: string;
  date: string;
  type: string;
  direction: 'IN' | 'OUT';
  description: string;
  amount: string;
}

function toCents(value: string): bigint {
  const match = value.match(/^(-?)(\d+)(?:\.(\d{1,2}))?$/);

  if (!match) {
    throw new Error(`Format nominal tidak valid: ${value}`);
  }

  const sign = match[1] === '-' ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] ?? '').padEnd(2, '0'));

  return sign * (whole * 100n + fraction);
}

function formatCents(value: bigint): string {
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;

  return `${sign}${absolute / 100n}.${(absolute % 100n)
    .toString()
    .padStart(2, '0')}`;
}

function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseDate(value: string, field: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${field} tidak valid`);
  }

  return date;
}

@Injectable()
export class CashflowService {
  constructor(private readonly prisma: PrismaService) {}

  async getProjectCashflow(
    projectId: string,
    query: CashflowQueryDto,
    user: AuthUser,
  ) {
    const startDate = parseDate(query.startDate, 'startDate');
    const endDate = parseDate(query.endDate, 'endDate');

    if (startDate > endDate) {
      throw new BadRequestException(
        'startDate tidak boleh melewati endDate',
      );
    }

    const endExclusive = new Date(endDate);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: {
        id: true,
        name: true,
        contractValue: true,
        initialCapital: true,
      },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    const baseWhere = {
      projectId,
    };

    const [
      previousPayments,
      previousExpenses,
      periodPayments,
      periodExpenses,
      unpaidPayroll,
    ] = await Promise.all([
      // Penerimaan klien sebelum periode.
      this.prisma.projectPayment.findMany({
        where: {
          ...baseWhere,
          receivedAt: { lt: startDate },
        },
      }),

      // Pengeluaran aktual sebelum periode.
      this.prisma.expense.findMany({
        where: {
          ...baseWhere,
          date: { lt: startDate },
        },
      }),

      // Penerimaan klien dalam periode.
      this.prisma.projectPayment.findMany({
        where: {
          ...baseWhere,
          receivedAt: {
            gte: startDate,
            lt: endExclusive,
          },
        },
      }),

      // Pengeluaran aktual dalam periode.
      this.prisma.expense.findMany({
        where: {
          ...baseWhere,
          date: {
            gte: startDate,
            lt: endExclusive,
          },
        },
      }),

      // Kewajiban payroll (informational, tidak mengurangi saldo kas).
      this.prisma.payrollDetail.findMany({
        where: {
          payroll: { projectId },
          status: PayrollStatus.UNPAID,
        },
        select: {
          id: true,
          totalAmount: true,
        },
      }),
    ]);

    const initialCapital = toCents(
      project.initialCapital.toString(),
    );

    const previousIncome = previousPayments.reduce(
      (total, item) => total + toCents(item.amount.toString()),
      0n,
    );

    const previousExpense = previousExpenses.reduce(
      (total, item) => total + toCents(item.amount.toString()),
      0n,
    );

    const periodIncome = periodPayments.reduce(
      (total, item) => total + toCents(item.amount.toString()),
      0n,
    );

    const periodExpense = periodExpenses.reduce(
      (total, item) => total + toCents(item.amount.toString()),
      0n,
    );

    const unpaidPayrollTotal = unpaidPayroll.reduce(
      (total, item) => total + toCents(item.totalAmount.toString()),
      0n,
    );

    const openingBalance =
      initialCapital +
      previousIncome -
      previousExpense;

    const totalIncome = periodIncome;
    const totalExpenses = periodExpense;

    const closingBalance =
      openingBalance + totalIncome - totalExpenses;

    const transactions: CashflowTransaction[] = [
      ...periodPayments.map((item) => ({
        id: item.id,
        date: dateOnly(item.receivedAt),
        type: item.type,
        direction: 'IN' as const,
        description:
          item.description ?? `Penerimaan ${item.type}`,
        amount: item.amount.toString(),
      })),

      ...periodExpenses.map((item) => ({
        id: item.id,
        date: dateOnly(item.date),
        type: item.category,
        direction: 'OUT' as const,
        description: item.description,
        amount: item.amount.toString(),
      })),
    ].sort((a, b) => a.date.localeCompare(b.date));

    return {
      project: {
        id: project.id,
        name: project.name,
        contractValue: project.contractValue.toString(),
      },

      period: {
        startDate: query.startDate,
        endDate: query.endDate,
      },

      summary: {
        initialCapital: formatCents(initialCapital),
        openingBalance: formatCents(openingBalance),
        totalIncome: formatCents(totalIncome),
        totalExpenses: formatCents(totalExpenses),
        totalExpenseRecords: formatCents(periodExpense),
        closingBalance: formatCents(closingBalance),
        unpaidPayroll: formatCents(unpaidPayrollTotal),
        unpaidPayrollCount: unpaidPayroll.length,
      },

      transactions,
    };
  }
}
