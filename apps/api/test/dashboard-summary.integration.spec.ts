import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/prisma/prisma.service.js';
import { DashboardService } from '../src/dashboard/dashboard.service.js';
import { PayrollService } from '../src/payroll/payroll.service.js';

describe('DashboardSummary Real PostgreSQL Integration', () => {
  let prisma: PrismaService;
  let dashboardService: DashboardService;
  let payrollService: PayrollService;

  const runId = Date.now().toString();
  let directorId = '';
  let supervisorId = '';
  let workerId = '';
  const createdProjectIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    dashboardService = new DashboardService(prisma);
    payrollService = new PayrollService(prisma);

    const director = await prisma.user.create({
      data: {
        name: `Dash Director ${runId}`,
        email: `dash-dir-${runId}@test.local`,
        password: 'hash',
        role: 'DIRECTOR',
      },
    });
    directorId = director.id;

    const supervisor = await prisma.user.create({
      data: {
        name: `Dash Supervisor ${runId}`,
        email: `dash-sup-${runId}@test.local`,
        password: 'hash',
        role: 'SUPERVISOR',
      },
    });
    supervisorId = supervisor.id;

    const worker = await prisma.worker.create({
      data: {
        name: `Dash Worker ${runId}`,
        defaultJobTitle: 'Tukang',
        defaultDailyWage: '500000.00',
      },
    });
    workerId = worker.id;

    // 1. Project without expenses
    const pNoExp = await prisma.project.create({
      data: {
        name: `NoExp ${runId}`,
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T00:00:00.000Z'),
        contractValue: '100000000.00',
        initialCapital: '50000000.00',
        supervisorId,
      },
    });
    createdProjectIds.push(pNoExp.id);

    // 2. Project with initialCapital = 0 and expense > 0
    const pZeroCap = await prisma.project.create({
      data: {
        name: `ZeroCap ${runId}`,
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T00:00:00.000Z'),
        contractValue: '50000000.00',
        initialCapital: '0.00',
        supervisorId,
      },
    });
    createdProjectIds.push(pZeroCap.id);
    await prisma.expense.create({
      data: {
        projectId: pZeroCap.id,
        date: new Date('2026-12-02T00:00:00.000Z'),
        category: 'MATERIAL',
        description: 'Tanah',
        amount: '1000000.00',
        createdById: supervisorId,
      },
    });

    // 3. Project with Payroll obligation + actual cash Expense (must NOT double count)
    const pWithPayroll = await prisma.project.create({
      data: {
        name: `WithPayroll ${runId}`,
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T00:00:00.000Z'),
        contractValue: '200000000.00',
        initialCapital: '10000000.00',
        supervisorId,
      },
    });
    createdProjectIds.push(pWithPayroll.id);

    await prisma.attendance.create({
      data: {
        date: new Date('2026-12-03T00:00:00.000Z'),
        projectId: pWithPayroll.id,
        workerId,
        status: 'PRESENT',
        jobTitle: 'Tukang',
        dailyWage: '2000000.00',
        overtimeHours: '0.00',
        overtimeAmount: '0.00',
        createdById: supervisorId,
      },
    });

    await payrollService.create(
      {
        projectId: pWithPayroll.id,
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      },
      { sub: directorId, role: 'DIRECTOR' },
    );

    // Record actual cash wage payment as Expense (Rp 2.000.000) + Material (Rp 9.000.000) = Rp 11.000.000 (> Rp 10.000.000)
    await prisma.expense.createMany({
      data: [
        {
          projectId: pWithPayroll.id,
          date: new Date('2026-12-07T00:00:00.000Z'),
          category: 'OPERATIONAL',
          description: 'Pembayaran tunai upah pekerja',
          amount: '2000000.00',
          createdById: directorId,
        },
        {
          projectId: pWithPayroll.id,
          date: new Date('2026-12-08T00:00:00.000Z'),
          category: 'MATERIAL',
          description: 'Material proyek',
          amount: '9000000.00',
          createdById: supervisorId,
        },
      ],
    });
  });

  afterAll(async () => {
    if (createdProjectIds.length > 0) {
      await prisma.attendance.deleteMany({
        where: { projectId: { in: createdProjectIds } },
      });
      await prisma.expense.deleteMany({
        where: { projectId: { in: createdProjectIds } },
      });
      await prisma.payrollDetail.deleteMany({
        where: { payroll: { projectId: { in: createdProjectIds } } },
      });
      await prisma.payroll.deleteMany({
        where: { projectId: { in: createdProjectIds } },
      });
      await prisma.project.deleteMany({
        where: { id: { in: createdProjectIds } },
      });
    }
    if (workerId) {
      await prisma.worker.deleteMany({ where: { id: workerId } });
    }
    if (directorId || supervisorId) {
      await prisma.user.deleteMany({
        where: { id: { in: [directorId, supervisorId].filter(Boolean) } },
      });
    }
    await prisma.$disconnect();
  });

  it('aggregates expenses without double counting payroll and flags zero-capital & over-budget projects safely', async () => {
    const summary = await dashboardService.getSummary();

    expect(summary.totalProjects).toBeGreaterThanOrEqual(3);
    expect(summary.riskThresholdPercent).toBe(80);

    const zeroCapItem = summary.projectsAtRisk.find(
      (p) => p.projectId === createdProjectIds[1],
    );
    expect(zeroCapItem).toBeDefined();
    expect(zeroCapItem!.budgetUtilization).toBeNull();
    expect(zeroCapItem!.overBudget).toBe(true);
    expect(zeroCapItem!.riskLevel).toBe('OVER_BUDGET');

    const payrollProjItem = summary.projectsAtRisk.find(
      (p) => p.projectId === createdProjectIds[2],
    );
    expect(payrollProjItem).toBeDefined();
    // Actual expenses must be 11,000,000 (2M + 9M), NOT 13,000,000 (no payroll double count)
    expect(payrollProjItem!.actualExpenses).toBe(11000000);
    expect(payrollProjItem!.budgetUtilization).toBe(110);
    expect(payrollProjItem!.overBudget).toBe(true);

    // Project without expenses must NOT be in projectsAtRisk
    const noExpItem = summary.projectsAtRisk.find(
      (p) => p.projectId === createdProjectIds[0],
    );
    expect(noExpItem).toBeUndefined();
  });
});
