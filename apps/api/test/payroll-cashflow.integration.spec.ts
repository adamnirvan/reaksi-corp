import 'dotenv/config';
import { ConflictException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/prisma/prisma.service.js';
import { PayrollService } from '../src/payroll/payroll.service.js';
import { CashflowService } from '../src/cashflow/cashflow.service.js';

describe('Payroll & Cashflow Real PostgreSQL Integration', () => {
  let prisma: PrismaService;
  let payrollService: PayrollService;
  let cashflowService: CashflowService;

  const runId = Date.now().toString();
  let directorId = '';
  let supervisorId = '';
  let workerId = '';
  let projectId = '';

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    payrollService = new PayrollService(prisma);
    cashflowService = new CashflowService(prisma);

    const director = await prisma.user.create({
      data: {
        name: `Test Director ${runId}`,
        email: `dir-${runId}@test.local`,
        password: 'hash',
        role: 'DIRECTOR',
      },
    });
    directorId = director.id;

    const supervisor = await prisma.user.create({
      data: {
        name: `Test Supervisor ${runId}`,
        email: `sup-${runId}@test.local`,
        password: 'hash',
        role: 'SUPERVISOR',
      },
    });
    supervisorId = supervisor.id;

    const worker = await prisma.worker.create({
      data: {
        name: `Test Worker ${runId}`,
        defaultJobTitle: 'Tukang Taman',
        defaultDailyWage: '150000.00',
      },
    });
    workerId = worker.id;

    const project = await prisma.project.create({
      data: {
        name: `Integration Project ${runId}`,
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T00:00:00.000Z'),
        contractValue: '200000000.00',
        initialCapital: '100000000.00',
        supervisorId,
      },
    });
    projectId = project.id;

    // Seed attendances for sequential, overlapping, and concurrent tests
    await prisma.attendance.createMany({
      data: [
        {
          date: new Date('2026-12-02T00:00:00.000Z'),
          projectId,
          workerId,
          status: 'PRESENT',
          jobTitle: 'Tukang Taman',
          dailyWage: '150000.00',
          overtimeHours: '2.00',
          overtimeAmount: '50000.00',
          createdById: supervisorId,
        },
        {
          date: new Date('2026-12-12T00:00:00.000Z'),
          projectId,
          workerId,
          status: 'PRESENT',
          jobTitle: 'Tukang Taman',
          dailyWage: '150000.00',
          overtimeHours: '0.00',
          overtimeAmount: '0.00',
          createdById: supervisorId,
        },
        {
          date: new Date('2026-12-16T00:00:00.000Z'),
          projectId,
          workerId,
          status: 'PRESENT',
          jobTitle: 'Tukang Taman',
          dailyWage: '150000.00',
          overtimeHours: '0.00',
          overtimeAmount: '0.00',
          createdById: supervisorId,
        },
      ],
    });
  });

  afterAll(async () => {
    if (projectId) {
      await prisma.attendance.deleteMany({ where: { projectId } });
      await prisma.expense.deleteMany({ where: { projectId } });
      await prisma.projectPayment.deleteMany({ where: { projectId } });
      await prisma.payrollDetail.deleteMany({
        where: { payroll: { projectId } },
      });
      await prisma.payroll.deleteMany({ where: { projectId } });
      await prisma.project.deleteMany({ where: { id: projectId } });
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

  it('generates payroll without reducing cashflow, then reduces cashflow once on Expense', async () => {
    const director = { sub: directorId, role: 'DIRECTOR' };

    const payroll = await payrollService.create(
      { projectId, startDate: '2026-12-01', endDate: '2026-12-07' },
      director,
    );
    expect(Number(payroll.details[0].totalAmount)).toBe(200000);

    // Cashflow before Expense: still 100,000,000.00
    const cfBefore = await cashflowService.getProjectCashflow(
      projectId,
      { startDate: '2026-12-01', endDate: '2026-12-31' },
      director,
    );
    expect(cfBefore.summary.closingBalance).toBe('100000000.00');

    // Record actual cash Expense + client ProjectPayment
    await prisma.projectPayment.create({
      data: {
        projectId,
        type: 'INITIAL',
        amount: '50000000.00',
        receivedAt: new Date('2026-12-05T00:00:00.000Z'),
        description: 'DP Klien',
      },
    });
    await prisma.expense.create({
      data: {
        projectId,
        date: new Date('2026-12-07T00:00:00.000Z'),
        category: 'OPERATIONAL',
        description: 'Pembayaran tunai upah',
        amount: '200000.00',
        createdById: directorId,
      },
    });

    const cfAfter = await cashflowService.getProjectCashflow(
      projectId,
      { startDate: '2026-12-01', endDate: '2026-12-31' },
      director,
    );
    // 100,000,000 + 50,000,000 - 200,000 = 149,800,000.00
    expect(cfAfter.summary.totalIncome).toBe('50000000.00');
    expect(cfAfter.summary.totalExpenses).toBe('200000.00');
    expect(cfAfter.summary.closingBalance).toBe('149800000.00');
  });

  it('rejects sequential overlapping period', async () => {
    const director = { sub: directorId, role: 'DIRECTOR' };
    await expect(
      payrollService.create(
        { projectId, startDate: '2026-12-05', endDate: '2026-12-10' },
        director,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('prevents concurrent overlapping payroll creation via PostgreSQL row lock', async () => {
    const director = { sub: directorId, role: 'DIRECTOR' };

    const results = await Promise.allSettled([
      payrollService.create(
        { projectId, startDate: '2026-12-11', endDate: '2026-12-15' },
        director,
      ),
      payrollService.create(
        { projectId, startDate: '2026-12-13', endDate: '2026-12-18' },
        director,
      ),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException,
    );
  });

  it('preserves historical payroll snapshot when worker profile changes', async () => {
    const director = { sub: directorId, role: 'DIRECTOR' };

    await prisma.worker.update({
      where: { id: workerId },
      data: { defaultDailyWage: '999999.00', defaultJobTitle: 'Mandor' },
    });

    const list = await payrollService.findAll(director, { projectId });
    const firstPayroll = list.find(
      (p) => p.startDate.toISOString().slice(0, 10) === '2026-12-01',
    );
    expect(firstPayroll).toBeDefined();
    expect(firstPayroll!.details[0].totalAmount.toString()).toBe('200000');
  });
});
