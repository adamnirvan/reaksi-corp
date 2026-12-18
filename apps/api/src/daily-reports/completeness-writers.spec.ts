import { describe, expect, it, vi } from 'vitest';
import { DailyReportsService } from './daily-reports.service.js';
import { AttendanceService } from '../attendance/attendance.service.js';
import { ExpensesService } from '../expenses/expenses.service.js';

describe('completeness invalidation in actual writers', () => {
  it('DailyReportsService writes expenses and invalidates on the same transaction client', async () => {
    const tx = { attendance: { createMany: vi.fn() }, expense: { createMany: vi.fn() } };
    const prisma = { project: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', status: 'ACTIVE' }) }, $transaction: vi.fn((fn) => fn(tx)) } as any;
    const invalidate = vi.fn();
    const service = new DailyReportsService(prisma, { invalidate } as any);
    await service.create({ projectId: 'p1', date: '2026-12-10', expenses: [{ category: 'MATERIAL', description: 'Bahan', amount: '10' }] } as any, { sub: 's1', role: 'SUPERVISOR' });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledWith(tx, 'p1', new Date('2026-12-10T00:00:00.000Z'), 'expenses');
  });

  it('AttendanceService creates records and invalidates inside the same transaction', async () => {
    const tx = { attendance: { createMany: vi.fn(), findMany: vi.fn().mockResolvedValue([]) } };
    const prisma = { project: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', status: 'ACTIVE' }) }, worker: { findMany: vi.fn().mockResolvedValue([{ id: 'w1' }]) }, $transaction: vi.fn((fn) => fn(tx)) } as any;
    const invalidate = vi.fn();
    const service = new AttendanceService(prisma, { invalidate } as any);
    await service.createDaily({ projectId: 'p1', date: '2026-12-10', records: [{ workerId: 'w1', status: 'PRESENT', dailyWage: '10', overtimeHours: '0', overtimeAmount: '0' }] } as any, { sub: 's1', role: 'SUPERVISOR' });
    expect(invalidate).toHaveBeenCalledWith(tx, 'p1', new Date('2026-12-10T00:00:00.000Z'), 'attendance');
  });

  it('ExpensesService creates records and invalidates inside the same transaction', async () => {
    const tx = { expense: { createMany: vi.fn(), findMany: vi.fn().mockResolvedValue([]) } };
    const prisma = { project: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', status: 'ACTIVE' }) }, $transaction: vi.fn((fn) => fn(tx)) } as any;
    const invalidate = vi.fn();
    const service = new ExpensesService(prisma, { invalidate } as any);
    await service.createDaily({ projectId: 'p1', date: '2026-12-10', records: [{ category: 'MATERIAL', description: 'Bahan', amount: '10' }] } as any, { sub: 's1', role: 'SUPERVISOR' });
    expect(invalidate).toHaveBeenCalledWith(tx, 'p1', new Date('2026-12-10T00:00:00.000Z'), 'expenses');
  });

  it('AttendanceService.update changes the row and invalidates with the same transaction client', async () => {
    const date = new Date('2026-12-10T00:00:00.000Z');
    const tx = { attendance: { update: vi.fn().mockResolvedValue({ id: 'a1' }) } };
    const prisma = {
      attendance: { findFirst: vi.fn().mockResolvedValue({ id: 'a1', projectId: 'p1', date, status: 'PRESENT', dailyWage: { toString: () => '10' }, overtimeHours: { toString: () => '0' }, overtimeAmount: { toString: () => '0' }, payrollDetailId: null, project: { status: 'ACTIVE' } }) },
      $transaction: vi.fn((fn) => fn(tx)),
    } as any;
    const invalidate = vi.fn();
    const service = new AttendanceService(prisma, { invalidate } as any);
    await service.update('a1', { dailyWage: '15' } as any, { sub: 's1', role: 'SUPERVISOR' });
    expect(tx.attendance.update).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledWith(tx, 'p1', date, 'attendance');
  });

  it('ExpensesService.update changes the row and invalidates with the same transaction client', async () => {
    const date = new Date('2026-12-10T00:00:00.000Z');
    const tx = { expense: { update: vi.fn().mockResolvedValue({ id: 'e1' }) } };
    const prisma = {
      expense: { findFirst: vi.fn().mockResolvedValue({ id: 'e1', projectId: 'p1', date, amount: '10', project: { status: 'ACTIVE' } }) },
      $transaction: vi.fn((fn) => fn(tx)),
    } as any;
    const invalidate = vi.fn();
    const service = new ExpensesService(prisma, { invalidate } as any);
    await service.update('e1', { amount: '15' } as any, { sub: 's1', role: 'SUPERVISOR' });
    expect(tx.expense.update).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalledWith(tx, 'p1', date, 'expenses');
  });

  it('does not invalidate when an Attendance or Expense update fails', async () => {
    const date = new Date('2026-12-10T00:00:00.000Z');
    const invalidateAttendance = vi.fn();
    const txAttendance = { attendance: { update: vi.fn().mockRejectedValue(new Error('attendance update failed')) } };
    const attendancePrisma = {
      attendance: { findFirst: vi.fn().mockResolvedValue({ id: 'a1', projectId: 'p1', date, status: 'PRESENT', dailyWage: { toString: () => '10' }, overtimeHours: { toString: () => '0' }, overtimeAmount: { toString: () => '0' }, payrollDetailId: null, project: { status: 'ACTIVE' } }) },
      $transaction: vi.fn((fn) => fn(txAttendance)),
    } as any;
    await expect(new AttendanceService(attendancePrisma, { invalidate: invalidateAttendance } as any).update('a1', { dailyWage: '15' } as any, { sub: 's1', role: 'SUPERVISOR' })).rejects.toThrow('attendance update failed');
    expect(invalidateAttendance).not.toHaveBeenCalled();

    const invalidateExpense = vi.fn();
    const txExpense = { expense: { update: vi.fn().mockRejectedValue(new Error('expense update failed')) } };
    const expensePrisma = {
      expense: { findFirst: vi.fn().mockResolvedValue({ id: 'e1', projectId: 'p1', date, amount: '10', project: { status: 'ACTIVE' } }) },
      $transaction: vi.fn((fn) => fn(txExpense)),
    } as any;
    await expect(new ExpensesService(expensePrisma, { invalidate: invalidateExpense } as any).update('e1', { amount: '15' } as any, { sub: 's1', role: 'SUPERVISOR' })).rejects.toThrow('expense update failed');
    expect(invalidateExpense).not.toHaveBeenCalled();
  });

  it('does not run invalidation when a writer fails before reaching it', async () => {
    const tx = { expense: { createMany: vi.fn().mockRejectedValue(new Error('write failed')) } };
    const prisma = { project: { findFirst: vi.fn().mockResolvedValue({ id: 'p1', status: 'ACTIVE' }) }, $transaction: vi.fn((fn) => fn(tx)) } as any;
    const invalidate = vi.fn();
    const service = new ExpensesService(prisma, { invalidate } as any);
    await expect(service.createDaily({ projectId: 'p1', date: '2026-12-10', records: [{ category: 'MATERIAL', description: 'Bahan', amount: '10' }] } as any, { sub: 's1', role: 'SUPERVISOR' })).rejects.toThrow('write failed');
    expect(invalidate).not.toHaveBeenCalled();
  });
});
