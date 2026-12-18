import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DailyReportCompletenessService } from './daily-report-completeness.service.js';

function service(project: unknown = { id: 'p1', supervisorId: 's1', startDate: new Date('2026-12-01Z'), endDate: new Date('2026-12-31Z') }) {
  const prisma = {
    project: { findFirst: vi.fn().mockResolvedValue(project), findUnique: vi.fn().mockResolvedValue({ id: 'p1' }) },
    dailyReport: { upsert: vi.fn().mockResolvedValue({}), findMany: vi.fn().mockResolvedValue([]) },
  } as any;
  return { instance: new DailyReportCompletenessService(prisma), prisma };
}

describe('DailyReportCompletenessService', () => {
  it('confirms nil attendance or expense independently and is idempotent', async () => {
    const { instance, prisma } = service();
    await instance.confirm('p1', '2026-12-10', 'attendance', { sub: 's1', role: 'SUPERVISOR' });
    await instance.confirm('p1', '2026-12-10', 'expenses', { sub: 's1', role: 'SUPERVISOR' });
    expect(prisma.dailyReport.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.dailyReport.upsert.mock.calls[0][0].create).toHaveProperty('attendanceConfirmedById', 's1');
    expect(prisma.dailyReport.upsert.mock.calls[1][0].create).toHaveProperty('expensesConfirmedById', 's1');
  });

  it('blocks Director confirmation and a Supervisor assigned to another project', async () => {
    const { instance } = service();
    await expect(instance.confirm('p1', '2026-12-10', 'attendance', { sub: 'd1', role: 'DIRECTOR' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service(null).instance.confirm('p1', '2026-12-10', 'expenses', { sub: 's2', role: 'SUPERVISOR' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('reports both confirmations as missing for an unconfirmed historical date', async () => {
    const { instance } = service();
    await expect(instance.getStatus('p1', '2026-12-10', '2026-12-10', { sub: 'd1', role: 'DIRECTOR' })).resolves.toMatchObject({
      days: [{ complete: false, missingSections: ['attendance', 'expenses'] }],
    });
  });

  it('resets only the section changed, inside the caller transaction', async () => {
    const { instance } = service();
    const tx = { dailyReport: { upsert: vi.fn().mockResolvedValue({}) } } as any;
    await instance.invalidate(tx, 'p1', new Date('2026-12-10Z'), 'attendance');
    expect(tx.dailyReport.upsert.mock.calls[0][0].update).toEqual({ attendanceConfirmedAt: null, attendanceConfirmedById: null });
  });
});
