import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ForbiddenException, type INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { DailyReportsController } from './daily-reports.controller.js';
import { DailyReportsService } from './daily-reports.service.js';
import { DailyReportCompletenessService } from './daily-report-completeness.service.js';

describe('DailyReports completeness HTTP authorization', () => {
  let app: INestApplication;
  const completeness = {
    confirm: vi.fn(async (projectId: string, _date: string, _section: string, user: { sub: string }) => {
      if (projectId !== '00000000-0000-4000-8000-000000000001' || user.sub !== 'supervisor-1') throw new ForbiddenException('denied');
      return { confirmed: true };
    }),
    getStatus: vi.fn().mockResolvedValue({ projectId: '00000000-0000-4000-8000-000000000001', days: [] }),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [DailyReportsController],
      providers: [
        RolesGuard,
        JwtAuthGuard,
        { provide: JwtService, useValue: { verifyAsync: vi.fn(async (token: string) => ({ sub: token === 'director' ? 'director-1' : 'supervisor-1', role: token === 'director' ? 'DIRECTOR' : 'SUPERVISOR' })) } },
        { provide: DailyReportsService, useValue: {} },
        { provide: DailyReportCompletenessService, useValue: completeness },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterEach(async () => { await app.close(); vi.clearAllMocks(); });

  it('allows assigned Supervisor confirmation, denies Director confirmation, and reserves status for Director', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const path = `/api/v1/daily-reports/${id}/2026-12-10/attendance/confirm`;
    await request(app.getHttpServer()).patch(path).set('Authorization', 'Bearer supervisor').expect(200);
    await request(app.getHttpServer()).patch('/api/v1/daily-reports/00000000-0000-4000-8000-000000000002/2026-12-10/attendance/confirm').set('Authorization', 'Bearer supervisor').expect(403);
    await request(app.getHttpServer()).patch(path).set('Authorization', 'Bearer director').expect(403);
    await request(app.getHttpServer()).get(`/api/v1/daily-reports/completeness?projectId=${id}&from=2026-12-10&to=2026-12-10`).set('Authorization', 'Bearer director').expect(200);
    await request(app.getHttpServer()).get(`/api/v1/daily-reports/completeness?projectId=${id}&from=2026-12-10&to=2026-12-10`).set('Authorization', 'Bearer supervisor').expect(403);
    expect(completeness.getStatus).toHaveBeenCalledTimes(1);
  });
});
