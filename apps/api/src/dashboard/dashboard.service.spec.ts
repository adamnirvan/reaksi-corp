import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DASHBOARD_RISK_THRESHOLD_PERCENT,
  DashboardService,
} from './dashboard.service.js';

describe('DashboardService', () => {
  const mockPrisma = {
    project: { findMany: vi.fn() },
    expense: { groupBy: vi.fn() },
  };

  let service: DashboardService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DashboardService(mockPrisma as never);
  });

  it('returns zeroed summary when no projects exist', async () => {
    mockPrisma.project.findMany.mockResolvedValue([]);
    mockPrisma.expense.groupBy.mockResolvedValue([]);

    const res = await service.getSummary();
    expect(res).toEqual({
      totalProjects: 0,
      totalContractValue: 0,
      totalInitialCapital: 0,
      totalActualExpenses: 0,
      overBudgetCount: 0,
      riskThresholdPercent: DASHBOARD_RISK_THRESHOLD_PERCENT,
      projectsAtRisk: [],
    });
  });

  it('handles zero initialCapital without Infinity or NaN', async () => {
    mockPrisma.project.findMany.mockResolvedValue([
      {
        id: 'p-zero-1',
        name: 'Proyek Modal Nol Tanpa Expense',
        contractValue: '100000000.00',
        initialCapital: '0.00',
      },
      {
        id: 'p-zero-2',
        name: 'Proyek Modal Nol Dengan Expense',
        contractValue: '100000000.00',
        initialCapital: '0.00',
      },
    ]);
    mockPrisma.expense.groupBy.mockResolvedValue([
      { projectId: 'p-zero-2', _sum: { amount: '500000.00' } },
    ]);

    const res = await service.getSummary();
    expect(res.overBudgetCount).toBe(1);
    expect(res.projectsAtRisk).toHaveLength(1);
    expect(res.projectsAtRisk[0]).toMatchObject({
      projectId: 'p-zero-2',
      budgetUtilization: null,
      overBudget: true,
      riskLevel: 'OVER_BUDGET',
    });
  });

  it('handles exact 100% utilization (not overBudget) and >100% (overBudget)', async () => {
    mockPrisma.project.findMany.mockResolvedValue([
      {
        id: 'p-exact',
        name: 'Proyek Tepat Batas',
        contractValue: '200000000.00',
        initialCapital: '100000000.00',
      },
      {
        id: 'p-over',
        name: 'Proyek Over Budget',
        contractValue: '250000000.00',
        initialCapital: '100000000.00',
      },
      {
        id: 'p-safe',
        name: 'Proyek Aman',
        contractValue: '150000000.00',
        initialCapital: '100000000.00',
      },
    ]);
    mockPrisma.expense.groupBy.mockResolvedValue([
      { projectId: 'p-exact', _sum: { amount: '100000000.00' } },
      { projectId: 'p-over', _sum: { amount: '120000000.00' } },
      { projectId: 'p-safe', _sum: { amount: '50000000.00' } },
    ]);

    const res = await service.getSummary();
    expect(res.totalProjects).toBe(3);
    expect(res.totalContractValue).toBe(600000000);
    expect(res.totalInitialCapital).toBe(300000000);
    expect(res.totalActualExpenses).toBe(270000000);
    expect(res.overBudgetCount).toBe(1);
    expect(res.projectsAtRisk).toHaveLength(2);
    expect(res.projectsAtRisk[0]).toMatchObject({
      projectId: 'p-over',
      budgetUtilization: 120,
      overBudget: true,
      riskLevel: 'OVER_BUDGET',
    });
    expect(res.projectsAtRisk[1]).toMatchObject({
      projectId: 'p-exact',
      budgetUtilization: 100,
      overBudget: false,
      riskLevel: 'WARNING',
    });
  });
});
