import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectStatus } from '../generated/prisma/enums.js';
import type {
  DashboardSummaryResponseDto,
  ProjectAtRiskDto,
} from './dto/dashboard-summary-response.dto.js';

export const DASHBOARD_RISK_THRESHOLD_PERCENT = 80;

function toCents(value: unknown): bigint {
  if (value === null || value === undefined) return 0n;
  const raw = String(value).trim();
  if (!raw) return 0n;
  const match = raw.match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (!match) {
    const num = Number(raw);
    if (!Number.isFinite(num)) return 0n;
    return BigInt(Math.round(num * 100));
  }
  const sign = match[1] === '-' ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fracStr = (match[3] ?? '').padEnd(2, '0').slice(0, 2);
  const fraction = BigInt(fracStr);
  return sign * (whole * 100n + fraction);
}

function centsToNumber(cents: bigint): number {
  return Number((Number(cents) / 100).toFixed(2));
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(): Promise<DashboardSummaryResponseDto> {
    // 2 query paralel tanpa N+1:
    // 1. Seluruh proyek (agregasi historis; schema Project belum memiliki kolom status/retentionStatus)
    // 2. Agregasi Expense aktual per proyek (tidak termasuk Payroll obligation)
    const [projects, expenseGroups] = await Promise.all([
      this.prisma.project.findMany({
        select: {
          id: true,
          name: true,
          status: true,
          contractValue: true,
          initialCapital: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.expense.groupBy({
        by: ['projectId'],
        _sum: {
          amount: true,
        },
      }),
    ]);

    const expenseByProject = new Map<string, bigint>();
    for (const group of expenseGroups) {
      expenseByProject.set(group.projectId, toCents(group._sum.amount));
    }

    let totalContractValueCents = 0n;
    let totalInitialCapitalCents = 0n;
    let totalActualExpensesCents = 0n;
    let overBudgetCount = 0;

    const projectsAtRisk: ProjectAtRiskDto[] = [];

    for (const project of projects) {
      const contractCents = toCents(project.contractValue);
      const capitalCents = toCents(project.initialCapital);
      const expensesCents = expenseByProject.get(project.id) ?? 0n;

      totalContractValueCents += contractCents;
      totalInitialCapitalCents += capitalCents;
      totalActualExpensesCents += expensesCents;

      const overBudget = expensesCents > capitalCents;
      if (overBudget) {
        overBudgetCount += 1;
      }

      // Hindari pembagian dengan nol jika initialCapital <= 0
      const budgetUtilization =
        capitalCents > 0n
          ? Number(
              ((Number(expensesCents) / Number(capitalCents)) * 100).toFixed(2),
            )
          : null;

      const isOperational =
        project.status === undefined ||
        project.status === ProjectStatus.ACTIVE ||
        project.status === ProjectStatus.RETENTION;

      const atRisk =
        isOperational &&
        (overBudget ||
          (budgetUtilization !== null &&
            budgetUtilization >= DASHBOARD_RISK_THRESHOLD_PERCENT));

      if (atRisk) {
        projectsAtRisk.push({
          projectId: project.id,
          projectName: project.name,
          contractValue: centsToNumber(contractCents),
          initialCapital: centsToNumber(capitalCents),
          actualExpenses: centsToNumber(expensesCents),
          budgetUtilization,
          overBudget,
          riskLevel: overBudget ? 'OVER_BUDGET' : 'WARNING',
        });
      }
    }

    // Urutkan proyek berisiko dari pemakaian modal tertinggi (null/over-budget tanpa modal di atas)
    projectsAtRisk.sort((a, b) => {
      if (a.budgetUtilization === null && b.budgetUtilization === null) {
        return b.actualExpenses - a.actualExpenses;
      }
      if (a.budgetUtilization === null) return -1;
      if (b.budgetUtilization === null) return 1;
      return b.budgetUtilization - a.budgetUtilization;
    });

    return {
      totalProjects: projects.length,
      totalContractValue: centsToNumber(totalContractValueCents),
      totalInitialCapital: centsToNumber(totalInitialCapitalCents),
      totalActualExpenses: centsToNumber(totalActualExpensesCents),
      overBudgetCount,
      riskThresholdPercent: DASHBOARD_RISK_THRESHOLD_PERCENT,
      projectsAtRisk,
    };
  }
}
