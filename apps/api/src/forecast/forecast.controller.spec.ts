import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ForecastController } from './forecast.controller.js';
import { ForecastService } from './forecast.service.js';

describe('ForecastController authorization (integration)', () => {
  let app: INestApplication;
  const forecastService = {
    getProjectForecast: vi.fn().mockResolvedValue({
      status: 'unavailable',
      projectId: '00000000-0000-4000-8000-000000000001',
      code: 'DATA_COMPLETENESS_UNVERIFIABLE',
      reason: 'Kelengkapan laporan belum dapat dibuktikan.',
    }),
  };

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      controllers: [ForecastController],
      providers: [
        RolesGuard,
        JwtAuthGuard,
        {
          provide: JwtService,
          useValue: {
            verifyAsync: vi.fn((token: string) => ({
              sub: token,
              role: token === 'director-token' ? 'DIRECTOR' : 'SUPERVISOR',
            })),
          },
        },
        { provide: ForecastService, useValue: forecastService },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    vi.clearAllMocks();
  });

  it('allows Director and blocks Supervisor and anonymous access', async () => {
    const url = '/api/v1/forecast/00000000-0000-4000-8000-000000000001';
    await request(app.getHttpServer())
      .get(url)
      .set('Authorization', 'Bearer director-token')
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('unavailable'));
    await request(app.getHttpServer())
      .get(url)
      .set('Authorization', 'Bearer supervisor-token')
      .expect(403);
    await request(app.getHttpServer()).get(url).expect(401);
    expect(forecastService.getProjectForecast).toHaveBeenCalledTimes(1);
  });
});
