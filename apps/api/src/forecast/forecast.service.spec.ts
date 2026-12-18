import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  findLatestEligibleCutoff,
  ForecastService,
} from './forecast.service.js';
import { ForecastClient } from './forecast-client.js';

const project = {
  id: 'project-1',
  status: 'ACTIVE',
  startDate: new Date('2026-12-01T00:00:00.000Z'),
  endDate: new Date('2027-01-20T00:00:00.000Z'),
};

function setup(result: unknown = project, complete = false) {
  const prisma = {
    project: { findUnique: vi.fn().mockResolvedValue(result) },
    dailyReport: { findMany: vi.fn().mockResolvedValue(complete ? Array.from({ length: 18 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, i + 1)), attendanceConfirmedAt: new Date(), expensesConfirmedAt: new Date() })) : []) },
    attendance: { findMany: vi.fn().mockResolvedValue([{ date: new Date('2026-12-01Z'), dailyWage: 100, overtimeAmount: 0 }]) },
    expense: { findMany: vi.fn().mockResolvedValue([{ date: new Date('2026-12-01Z'), category: 'MATERIAL', description: 'Bahan', amount: 50 }]) },
  } as never;
  const clientForecast = vi.fn().mockResolvedValue({ project: project.id, cutoff: '2026-12-18', forecast: 200, limit: 300, alert: false, version: 'ridge' });
  const client = { forecast: clientForecast } as unknown as ForecastClient;
  const completeness = { getStatus: vi.fn(async (id: string, from: string, to: string) => {
    const days = [];
    for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
      days.push({ date: d.toISOString().slice(0, 10), complete, missingSections: complete ? [] : ['attendance', 'expenses'] });
    }
    return { projectId: id, days };
  }) } as any;
  return { service: new ForecastService(prisma, client, completeness), prisma, clientForecast };
}

describe('forecast completeness and service', () => {
  it('selects the latest three day checkpoint while preserving three planned days', () => {
    expect(
      findLatestEligibleCutoff(
        { startDate: new Date('2026-01-01Z'), endDate: new Date('2026-01-20Z') },
        new Date('2026-01-12T12:00:00Z'),
      )?.toISOString(),
    ).toBe('2026-01-09T00:00:00.000Z');
  });

  it('returns unavailable without predicting when completeness is unprovable', async () => {
    const { service } = setup();
    await expect(
      service.getProjectForecast('project-1', { sub: 'director', role: 'DIRECTOR' }),
    ).resolves.toMatchObject({
      status: 'unavailable',
      projectId: 'project-1',
      code: 'DATA_COMPLETENESS_UNVERIFIABLE',
    });
  });

  it('calls FastAPI client after all dates are confirmed', async () => {
    const { service, clientForecast } = setup(project, true);
    const result = await service.getProjectForecast('project-1', { sub: 'director', role: 'DIRECTOR' });
    expect(clientForecast).toHaveBeenCalledOnce();
    expect(clientForecast.mock.calls[0][0].days).toHaveLength(15);
    expect(result).toMatchObject({ status: 'available', forecast: 200 });
  });

  it('rejects non-director users and missing projects', async () => {
    const { service } = setup();
    await expect(
      service.getProjectForecast('project-1', { sub: 'supervisor', role: 'SUPERVISOR' }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const missing = setup(null).service;
    await expect(
      missing.getProjectForecast('missing', { sub: 'director', role: 'DIRECTOR' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
