import 'dotenv/config';
import { BadRequestException } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { PrismaService } from '../src/prisma/prisma.service.js';
import { ProjectsService } from '../src/projects/projects.service.js';
import { AttendanceService } from '../src/attendance/attendance.service.js';
import { ExpensesService } from '../src/expenses/expenses.service.js';
import { DailyReportsService } from '../src/daily-reports/daily-reports.service.js';
import { DashboardService } from '../src/dashboard/dashboard.service.js';
import {
  AttendanceStatus,
  ExpenseCategory,
} from '../src/generated/prisma/enums.js';

describe('Project Lifecycle & Retention Real PostgreSQL Integration', () => {
  let prisma: PrismaService;
  let projectsService: ProjectsService;
  let attendanceService: AttendanceService;
  let expensesService: ExpensesService;
  let dailyReportsService: DailyReportsService;
  let dashboardService: DashboardService;

  const runId = Date.now().toString();
  let directorId = '';
  let supervisorId = '';
  let supervisorEmail = '';
  let workerId = '';
  const createdProjectIds: string[] = [];

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    projectsService = new ProjectsService(prisma);
    attendanceService = new AttendanceService(prisma);
    expensesService = new ExpensesService(prisma);
    dailyReportsService = new DailyReportsService(prisma);
    dashboardService = new DashboardService(prisma);

    const director = await prisma.user.create({
      data: {
        name: `LC Director ${runId}`,
        email: `lc-dir-${runId}@test.local`,
        password: 'hash',
        role: 'DIRECTOR',
      },
    });
    directorId = director.id;

    supervisorEmail = `lc-sup-${runId}@test.local`;
    const supervisor = await prisma.user.create({
      data: {
        name: `LC Supervisor ${runId}`,
        email: supervisorEmail,
        password: 'hash',
        role: 'SUPERVISOR',
      },
    });
    supervisorId = supervisor.id;

    const worker = await prisma.worker.create({
      data: {
        name: `LC Worker ${runId}`,
        defaultJobTitle: 'Tukang',
        defaultDailyWage: '150000.00',
      },
    });
    workerId = worker.id;
  });

  afterAll(async () => {
    if (createdProjectIds.length > 0) {
      await prisma.attendance.deleteMany({
        where: { projectId: { in: createdProjectIds } },
      });
      await prisma.expense.deleteMany({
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

  it('creates new project as ACTIVE even if endDate is in the past and initialCapital is exceeded', async () => {
    const project = await projectsService.create({
      name: `PastEnd ${runId}`,
      startDate: '2025-01-01',
      endDate: '2025-02-01', // past endDate
      contractValue: '100000000',
      initialCapital: '1000000',
      supervisorEmail,
    });
    createdProjectIds.push(project.id);
    expect(project.status).toBe('ACTIVE');

    // Exceed initialCapital
    await expensesService.createDaily(
      {
        projectId: project.id,
        date: '2026-12-10',
        records: [
          {
            category: ExpenseCategory.MATERIAL,
            description: 'Over budget expense',
            amount: '2000000',
          },
        ],
      },
      { sub: supervisorId, role: 'SUPERVISOR' },
    );

    const stillActive = await projectsService.findOne(project.id, {
      sub: directorId,
      role: 'DIRECTOR',
    });
    expect(stillActive.status).toBe('ACTIVE');
  });

  it('transitions ACTIVE -> RETENTION, allows operational activities during RETENTION, blocks premature completion, then completes and locks writes', async () => {
    const supervisor = { sub: supervisorId, role: 'SUPERVISOR' };
    const director = { sub: directorId, role: 'DIRECTOR' };

    const project = await projectsService.create({
      name: `Lifecycle ${runId}`,
      startDate: '2026-12-01',
      endDate: '2026-12-31',
      contractValue: '200000000',
      initialCapital: '10000000',
      supervisorEmail,
    });
    createdProjectIds.push(project.id);

    // ACTIVE allows AI insight
    const activeInsight = await dailyReportsService.generateInsights(
      {
        projectId: project.id,
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      },
      director,
    );
    expect(activeInsight.text).toBeTruthy();

    // ACTIVE -> RETENTION
    const retentionProj = await projectsService.startRetention(project.id);
    expect(retentionProj.status).toBe('RETENTION');
    expect(retentionProj.retentionStartedAt).not.toBeNull();
    expect(retentionProj.retentionEndsAt).not.toBeNull();

    // RETENTION rejects new AI insight
    await expect(
      dailyReportsService.generateInsights(
        {
          projectId: project.id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        },
        director,
      ),
    ).rejects.toThrow(BadRequestException);

    // RETENTION allows Attendance, Expense, and DailyReport
    await attendanceService.createDaily(
      {
        projectId: project.id,
        date: '2026-12-15',
        records: [
          {
            workerId,
            status: AttendanceStatus.PRESENT,
            jobTitle: 'Pemeliharaan',
            dailyWage: '150000',
            overtimeHours: '0',
            overtimeAmount: '0',
          },
        ],
      },
      supervisor,
    );

    await expensesService.createDaily(
      {
        projectId: project.id,
        date: '2026-12-15',
        records: [
          {
            category: ExpenseCategory.MAINTENANCE,
            description: 'Pupuk masa retensi',
            amount: '9500000',
          },
        ],
      },
      supervisor,
    );

    await dailyReportsService.create(
      {
        projectId: project.id,
        date: '2026-12-16',
        expenses: [
          {
            category: ExpenseCategory.OPERATIONAL,
            description: 'Laporan harian retensi',
            amount: '1000000', // total 10,500,000 > 10,000,000 initialCapital
          },
        ],
      },
      supervisor,
    );

    // Cannot complete before retentionEndsAt
    await expect(projectsService.complete(project.id)).rejects.toThrow(
      BadRequestException,
    );

    // Simulate retention period ended in DB
    await prisma.project.update({
      where: { id: project.id },
      data: { retentionEndsAt: new Date('2020-01-01T00:00:00.000Z') },
    });

    const completedProj = await projectsService.complete(project.id);
    expect(completedProj.status).toBe('COMPLETED');
    expect(completedProj.completedAt).not.toBeNull();

    // COMPLETED rejects new AI insight
    await expect(
      dailyReportsService.generateInsights(
        {
          projectId: project.id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        },
        director,
      ),
    ).rejects.toThrow(BadRequestException);

    // COMPLETED rejects new Attendance, Expense, and DailyReport
    await expect(
      attendanceService.createDaily(
        {
          projectId: project.id,
          date: '2026-12-17',
          records: [
            {
              workerId,
              status: AttendanceStatus.PRESENT,
              dailyWage: '150000',
              overtimeHours: '0',
              overtimeAmount: '0',
            },
          ],
        },
        supervisor,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      expensesService.createDaily(
        {
          projectId: project.id,
          date: '2026-12-17',
          records: [
            {
              category: ExpenseCategory.MATERIAL,
              description: 'Ditolak',
              amount: '100000',
            },
          ],
        },
        supervisor,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      dailyReportsService.create(
        {
          projectId: project.id,
          date: '2026-12-17',
          expenses: [
            {
              category: ExpenseCategory.OTHER,
              description: 'Ditolak',
              amount: '100000',
            },
          ],
        },
        supervisor,
      ),
    ).rejects.toThrow(BadRequestException);

    // Historical data remains readable
    const history = await expensesService.findAll(director, project.id);
    expect(history).toHaveLength(2);

    // Dashboard Summary includes COMPLETED in historical overBudgetCount/totals,
    // but excludes COMPLETED from projectsAtRisk
    const summary = await dashboardService.getSummary();
    expect(summary.totalActualExpenses).toBeGreaterThanOrEqual(10500000);
    expect(summary.overBudgetCount).toBeGreaterThanOrEqual(1);
    const inRiskList = summary.projectsAtRisk.find(
      (p) => p.projectId === project.id,
    );
    expect(inRiskList).toBeUndefined();
  }, 20_000);
});
