import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

describe('REAKSI CORP HTTP End-to-End Suite (reaksi_corp_test)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const runId = Date.now().toString();
  const directorEmail = `e2e-dir-${runId}@test.local`;
  const supervisor1Email = `e2e-sup1-${runId}@test.local`;
  const supervisor2Email = `e2e-sup2-${runId}@test.local`;
  const password = 'Password123!';

  let directorToken = '';
  let supervisor1Token = '';
  let supervisor2Token = '';

  let directorId = '';
  let supervisor1Id = '';
  let supervisor2Id = '';
  let workerId = '';
  let project1Id = '';
  let project2Id = '';
  let payrollId = '';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    const hashedPassword = await argon2.hash(password);

    const [dir, sup1, sup2, worker] = await Promise.all([
      prisma.user.create({
        data: {
          name: 'E2E Director',
          email: directorEmail,
          password: hashedPassword,
          role: 'DIRECTOR',
        },
      }),
      prisma.user.create({
        data: {
          name: 'E2E Supervisor 1',
          email: supervisor1Email,
          password: hashedPassword,
          role: 'SUPERVISOR',
        },
      }),
      prisma.user.create({
        data: {
          name: 'E2E Supervisor 2',
          email: supervisor2Email,
          password: hashedPassword,
          role: 'SUPERVISOR',
        },
      }),
      prisma.worker.create({
        data: {
          name: `E2E Worker ${runId}`,
          defaultJobTitle: 'Tukang Taman',
          defaultDailyWage: '150000.00',
        },
      }),
    ]);

    directorId = dir.id;
    supervisor1Id = sup1.id;
    supervisor2Id = sup2.id;
    workerId = worker.id;
  });

  afterAll(async () => {
    const projectIds = [project1Id, project2Id].filter(Boolean);
    if (projectIds.length > 0) {
      await prisma.attendance.deleteMany({
        where: { projectId: { in: projectIds } },
      });
      await prisma.expense.deleteMany({
        where: { projectId: { in: projectIds } },
      });
      await prisma.projectPayment.deleteMany({
        where: { projectId: { in: projectIds } },
      });
      await prisma.payrollDetail.deleteMany({
        where: { payroll: { projectId: { in: projectIds } } },
      });
      await prisma.payroll.deleteMany({
        where: { projectId: { in: projectIds } },
      });
      await prisma.project.deleteMany({
        where: { id: { in: projectIds } },
      });
    }
    if (workerId) {
      await prisma.worker.deleteMany({ where: { id: workerId } });
    }
    const userIds = [directorId, supervisor1Id, supervisor2Id].filter(Boolean);
    if (userIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await app.close();
  });

  // ------------------------------------------------------------------
  // 1. AUTHENTICATION
  // ------------------------------------------------------------------
  describe('Authentication', () => {
    it('logs in DIRECTOR and SUPERVISOR with valid credentials', async () => {
      const resDir = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: directorEmail, password })
        .expect(201);

      directorToken =
        resDir.body.accessToken ?? resDir.body.access_token ?? '';
      expect(directorToken).toBeTruthy();

      const resSup1 = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: supervisor1Email, password })
        .expect(201);
      supervisor1Token =
        resSup1.body.accessToken ?? resSup1.body.access_token ?? '';
      expect(supervisor1Token).toBeTruthy();

      const resSup2 = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: supervisor2Email, password })
        .expect(201);
      supervisor2Token =
        resSup2.body.accessToken ?? resSup2.body.access_token ?? '';
      expect(supervisor2Token).toBeTruthy();
    });

    it('rejects invalid login credentials with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: directorEmail, password: 'WrongPassword!' })
        .expect(401);
    });

    it('rejects /auth/me without JWT or with invalid JWT, and accepts valid JWT', async () => {
      await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .expect(401);

      const meRes = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(200);

      expect(meRes.body.role).toBe('DIRECTOR');
    });
  });

  // ------------------------------------------------------------------
  // 2. ROLE AUTHORIZATION & PROJECT CREATION
  // ------------------------------------------------------------------
  describe('Role Authorization', () => {
    it('allows DIRECTOR to create projects and forbids SUPERVISOR', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          name: 'Unauthorized Project',
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          contractValue: '100000000',
          initialCapital: '50000000',
          supervisorEmail: supervisor1Email,
        })
        .expect(403);

      const p1Res = await request(app.getHttpServer())
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          name: `E2E Project 1 ${runId}`,
          description: 'Assigned to Supervisor 1',
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          contractValue: '200000000',
          initialCapital: '10000000',
          supervisorEmail: supervisor1Email,
        })
        .expect(201);
      project1Id = p1Res.body.id;
      expect(p1Res.body.status).toBe('ACTIVE');

      const p2Res = await request(app.getHttpServer())
        .post('/api/v1/projects')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          name: `E2E Project 2 ${runId}`,
          description: 'Assigned to Supervisor 2',
          startDate: '2026-12-01',
          endDate: '2026-12-31',
          contractValue: '150000000',
          initialCapital: '80000000',
          supervisorEmail: supervisor2Email,
        })
        .expect(201);
      project2Id = p2Res.body.id;
    });

    it('restricts SUPERVISOR to assigned project only', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/projects/${project1Id}`)
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .expect(200);

      // Supervisor 1 cannot access Supervisor 2's project (404 NotFound)
      await request(app.getHttpServer())
        .get(`/api/v1/projects/${project2Id}`)
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .expect(404);
    });
  });

  // ------------------------------------------------------------------
  // 3. PROJECT LIFECYCLE & AI GATE (ACTIVE -> RETENTION -> COMPLETED)
  // ------------------------------------------------------------------
  describe('Project Lifecycle & AI Gate', () => {
    it('allows Attendance, Expense, Daily Report, and LLM Insight during ACTIVE', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/attendance')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-02',
          records: [
            {
              workerId,
              status: 'PRESENT',
              jobTitle: 'Tukang Taman',
              dailyWage: '150000',
              overtimeHours: '2',
              overtimeAmount: '50000',
            },
          ],
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-02',
          records: [
            {
              category: 'MATERIAL',
              description: 'Tanah taman',
              amount: '500000',
            },
          ],
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/daily-reports')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-03',
          expenses: [
            {
              category: 'OPERATIONAL',
              description: 'Operasional harian',
              amount: '300000',
            },
          ],
        })
        .expect(201);

      const aiRes = await request(app.getHttpServer())
        .post('/api/v1/daily-reports/insights')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          projectId: project1Id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        })
        .expect(201);

      expect(aiRes.body.text).toBeTruthy();
    });

    it('forbids SUPERVISOR from changing lifecycle, allows DIRECTOR to start RETENTION', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/projects/${project1Id}/start-retention`)
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .expect(403);

      const retRes = await request(app.getHttpServer())
        .patch(`/api/v1/projects/${project1Id}/start-retention`)
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(200);

      expect(retRes.body.status).toBe('RETENTION');
      expect(retRes.body.retentionStartedAt).toBeTruthy();
      expect(retRes.body.retentionEndsAt).toBeTruthy();
    });

    it('allows Attendance/Expense/DailyReport during RETENTION, but rejects new LLM Insight', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/attendance')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-10',
          records: [
            {
              workerId,
              status: 'PRESENT',
              jobTitle: 'Pemeliharaan',
              dailyWage: '150000',
              overtimeHours: '0',
              overtimeAmount: '0',
            },
          ],
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-10',
          records: [
            {
              category: 'MAINTENANCE',
              description: 'Pupuk retensi',
              amount: '200000',
            },
          ],
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/api/v1/daily-reports')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-11',
          expenses: [
            {
              category: 'MAINTENANCE',
              description: 'Penyiraman',
              amount: '100000',
            },
          ],
        })
        .expect(201);

      // AI rejected during RETENTION
      await request(app.getHttpServer())
        .post('/api/v1/daily-reports/insights')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          projectId: project1Id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        })
        .expect(400);
    });

    it('rejects premature completion, completes after retentionEndsAt, locks writes, and keeps history readable', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/projects/${project1Id}/complete`)
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .expect(403);

      await request(app.getHttpServer())
        .patch(`/api/v1/projects/${project1Id}/complete`)
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(400);

      await prisma.project.update({
        where: { id: project1Id },
        data: { retentionEndsAt: new Date('2020-01-01T00:00:00.000Z') },
      });

      const compRes = await request(app.getHttpServer())
        .patch(`/api/v1/projects/${project1Id}/complete`)
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(200);
      expect(compRes.body.status).toBe('COMPLETED');

      // COMPLETED rejects new Attendance, Expense, DailyReport, and LLM Insight
      await request(app.getHttpServer())
        .post('/api/v1/attendance')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-12',
          records: [
            {
              workerId,
              status: 'PRESENT',
              dailyWage: '150000',
              overtimeHours: '0',
              overtimeAmount: '0',
            },
          ],
        })
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/v1/expenses')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          date: '2026-12-12',
          records: [
            {
              category: 'MATERIAL',
              description: 'Ditolak',
              amount: '100000',
            },
          ],
        })
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/v1/daily-reports/insights')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          projectId: project1Id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        })
        .expect(400);

      // Historical reads still succeed
      const expHistory = await request(app.getHttpServer())
        .get(`/api/v1/expenses?projectId=${project1Id}`)
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(200);
      expect(expHistory.body.length).toBeGreaterThanOrEqual(3);
    });
  });

  // ------------------------------------------------------------------
  // 4. PAYROLL & DASHBOARD SUMMARY
  // ------------------------------------------------------------------
  describe('Payroll & Dashboard Summary', () => {
    it('restricts Payroll endpoints strictly to DIRECTOR', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/payroll')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/payroll')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .send({
          projectId: project1Id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        })
        .expect(403);

      const createRes = await request(app.getHttpServer())
        .post('/api/v1/payroll')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          projectId: project1Id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        })
        .expect(201);
      payrollId = createRes.body.id;

      // Duplicate period rejected with 409
      await request(app.getHttpServer())
        .post('/api/v1/payroll')
        .set('Authorization', `Bearer ${directorToken}`)
        .send({
          projectId: project1Id,
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        })
        .expect(409);

      const detailRes = await request(app.getHttpServer())
        .get(`/api/v1/payroll/${payrollId}`)
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(200);
      expect(detailRes.body.summary.totalAmount).toBe(200000);
    });

    it('restricts Dashboard Summary strictly to DIRECTOR and excludes COMPLETED from projectsAtRisk', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${supervisor1Token}`)
        .expect(403);

      const dashRes = await request(app.getHttpServer())
        .get('/api/v1/dashboard/summary')
        .set('Authorization', `Bearer ${directorToken}`)
        .expect(200);

      expect(dashRes.body).toHaveProperty('totalProjects');
      expect(dashRes.body).toHaveProperty('totalContractValue');
      expect(dashRes.body).toHaveProperty('totalInitialCapital');
      expect(dashRes.body).toHaveProperty('totalActualExpenses');
      expect(dashRes.body).toHaveProperty('overBudgetCount');
      expect(dashRes.body.riskThresholdPercent).toBe(80);
      expect(Array.isArray(dashRes.body.projectsAtRisk)).toBe(true);

      const completedInRisk = dashRes.body.projectsAtRisk.find(
        (p: { projectId: string }) => p.projectId === project1Id,
      );
      expect(completedInRisk).toBeUndefined();
    });
  });
});
