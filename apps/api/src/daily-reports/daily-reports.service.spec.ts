import { describe, expect, it, vi, beforeEach } from 'vitest';
import { BadRequestException, NotFoundException } from '@nestjs/common';

import { DailyReportsService } from './daily-reports.service.js';

describe('DailyReportsService', () => {
  const mockPrisma = {
    project: {
      findFirst: vi.fn(),
    },
    attendance: {
      findMany: vi.fn(),
    },
    expense: {
      findMany: vi.fn(),
    },
    projectPayment: {
      findMany: vi.fn(),
    },
  };

  let service: DailyReportsService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new DailyReportsService(mockPrisma as any);
  });

  it('throws NotFoundException when project is not accessible in getTrend', async () => {
    mockPrisma.project.findFirst.mockResolvedValue(null);

    await expect(
      service.getTrend(
        { projectId: '00000000-0000-0000-0000-000000000001' },
        { sub: 'user-1', role: 'SUPERVISOR' },
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('computes 7-day trend and remaining capital accurately', async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: 'proj-1',
      name: 'Perawatan Taman Summarecon',
      startDate: new Date('2026-12-01T00:00:00.000Z'),
      endDate: new Date('2027-03-01T00:00:00.000Z'),
      initialCapital: '150000000',
      contractValue: '200000000',
    });

    mockPrisma.attendance.findMany
      .mockResolvedValueOnce([
        {
          date: new Date('2026-12-10T00:00:00.000Z'),
          status: 'PRESENT',
          dailyWage: '150000',
          overtimeAmount: '50000',
        },
      ])
      .mockResolvedValueOnce([
        { dailyWage: '150000', overtimeAmount: '50000' },
      ]);

    mockPrisma.expense.findMany
      .mockResolvedValueOnce([
        { date: new Date('2026-12-10T00:00:00.000Z'), amount: '500000' },
      ])
      .mockResolvedValueOnce([{ amount: '500000' }]);

    mockPrisma.projectPayment.findMany.mockResolvedValueOnce([
      { amount: '180000000' },
    ]);

    const result = await service.getTrend(
      {
        projectId: 'proj-1',
        startDate: '2026-12-10',
        endDate: '2026-12-16',
      },
      { sub: 'dir-1', role: 'DIRECTOR' },
    );

    expect(result.days).toHaveLength(7);
    expect(result.days[0]).toMatchObject({
      date: '2026-12-10',
      presentCount: 1,
      totalWages: 200000,
      totalExpenses: 500000,
      totalSpending: 700000,
      hasReport: true,
    });
    expect(result.capital.initialCapital).toBe(150000000);
    expect(result.capital.remainingCapital).toBe(149300000);
  });

  it('returns detail report for a specific date', async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: 'proj-1',
      name: 'Perawatan Taman Summarecon',
    });
    mockPrisma.attendance.findMany.mockResolvedValue([
      {
        id: 'att-1',
        workerId: 'w-1',
        worker: { id: 'w-1', name: 'Pak Budi' },
        status: 'PRESENT',
        jobTitle: 'Tukang taman',
        dailyWage: '150000',
        overtimeHours: '2',
        overtimeAmount: '50000',
      },
    ]);
    mockPrisma.expense.findMany.mockResolvedValue([
      {
        id: 'exp-1',
        category: 'MATERIAL',
        description: 'Pembelian tanah taman',
        amount: '500000',
        referenceNumber: null,
      },
    ]);

    const detail = await service.getDetail(
      { projectId: 'proj-1', date: '2026-12-10' },
      { sub: 'dir-1', role: 'DIRECTOR' },
    );

    expect(detail.attendances).toHaveLength(1);
    expect(detail.expenses).toHaveLength(1);
    expect(detail.summary.totalSpending).toBe(700000);
  });

  it('rejects generateInsights when project status is RETENTION or COMPLETED', async () => {
    for (const status of ['RETENTION', 'COMPLETED'] as const) {
      mockPrisma.project.findFirst.mockResolvedValueOnce({
        id: 'proj-1',
        name: 'Perawatan Taman Summarecon',
        status,
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2027-03-01T00:00:00.000Z'),
        initialCapital: '150000000',
      });

      await expect(
        service.generateInsights(
          {
            projectId: 'proj-1',
            startDate: '2026-12-10',
            endDate: '2026-12-16',
          },
          { sub: 'dir-1', role: 'DIRECTOR' },
        ),
      ).rejects.toThrow(BadRequestException);
    }
  });
});
