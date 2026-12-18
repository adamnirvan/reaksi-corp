import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PayrollService } from './payroll.service.js';
import { AttendanceService } from '../attendance/attendance.service.js';

describe('PayrollService & Attendance Integrity', () => {
  const mockTx = {
    project: { findFirst: vi.fn() },
    payroll: {
      findFirst: vi.fn(),
      create: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },
    attendance: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    payrollDetail: { create: vi.fn() },
  };

  const mockPrisma = {
    $transaction: vi.fn(async (cb: (tx: typeof mockTx) => unknown) => cb(mockTx)),
    payroll: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    attendance: {
      findFirst: vi.fn(),
    },
  };

  let service: PayrollService;
  let attendanceService: AttendanceService;

  const director = { sub: 'dir-1', role: 'DIRECTOR' };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new PayrollService(mockPrisma as never);
    attendanceService = new AttendanceService(mockPrisma as never);
  });

  it('generates payroll with valid attendance and overtime accurately', async () => {
    mockTx.project.findFirst.mockResolvedValue({
      id: '00000000-0000-0000-0000-000000000001',
      name: 'Taman Summarecon',
    });
    mockTx.payroll.findFirst.mockResolvedValue(null);
    mockTx.attendance.findMany.mockResolvedValue([
      {
        id: 'att-1',
        workerId: 'w-1',
        dailyWage: '150000',
        overtimeAmount: '50000',
        worker: { id: 'w-1', name: 'Budi' },
      },
      {
        id: 'att-2',
        workerId: 'w-1',
        dailyWage: '150000',
        overtimeAmount: '25000',
        worker: { id: 'w-1', name: 'Budi' },
      },
    ]);
    mockTx.payroll.create.mockResolvedValue({ id: 'pay-1' });
    mockTx.payrollDetail.create.mockResolvedValue({ id: 'det-1' });
    mockTx.attendance.updateMany.mockResolvedValue({ count: 2 });
    mockTx.payroll.findUniqueOrThrow.mockResolvedValue({
      id: 'pay-1',
      project: { id: '00000000-0000-0000-0000-000000000001', name: 'Taman Summarecon' },
      details: [
        {
          id: 'det-1',
          workerId: 'w-1',
          totalWorkDays: 2,
          totalWage: '300000.00',
          totalOvertime: '75000.00',
          totalAmount: '375000.00',
          status: 'UNPAID',
        },
      ],
    });

    const result = await service.create(
      {
        projectId: '00000000-0000-0000-0000-000000000001',
        startDate: '2026-12-01',
        endDate: '2026-12-07',
      },
      director,
    );

    expect(mockTx.payrollDetail.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        totalWorkDays: 2,
        totalWage: '300000.00',
        totalOvertime: '75000.00',
        totalAmount: '375000.00',
        status: 'UNPAID',
      }),
    });
    expect(result.id).toBe('pay-1');
  });

  it('rejects duplicate or overlapping payroll period with ConflictException', async () => {
    mockTx.project.findFirst.mockResolvedValue({ id: 'p-1', name: 'Taman' });
    mockTx.payroll.findFirst.mockResolvedValue({ id: 'existing-pay' });

    await expect(
      service.create(
        {
          projectId: '00000000-0000-0000-0000-000000000001',
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        },
        director,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects concurrent race when attendance is already claimed by another transaction', async () => {
    mockTx.project.findFirst.mockResolvedValue({ id: 'p-1', name: 'Taman' });
    mockTx.payroll.findFirst.mockResolvedValue(null);
    mockTx.attendance.findMany.mockResolvedValue([
      {
        id: 'att-1',
        workerId: 'w-1',
        dailyWage: '150000',
        overtimeAmount: '0',
        worker: { id: 'w-1', name: 'Budi' },
      },
    ]);
    mockTx.payroll.create.mockResolvedValue({ id: 'pay-2' });
    mockTx.payrollDetail.create.mockResolvedValue({ id: 'det-2' });
    mockTx.attendance.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.create(
        {
          projectId: '00000000-0000-0000-0000-000000000001',
          startDate: '2026-12-08',
          endDate: '2026-12-14',
        },
        director,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('throws BadRequestException when no eligible attendance exists', async () => {
    mockTx.project.findFirst.mockResolvedValue({ id: 'p-1', name: 'Taman' });
    mockTx.payroll.findFirst.mockResolvedValue(null);
    mockTx.attendance.findMany.mockResolvedValue([]);

    await expect(
      service.create(
        {
          projectId: '00000000-0000-0000-0000-000000000001',
          startDate: '2026-12-01',
          endDate: '2026-12-07',
        },
        director,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents editing attendance once linked to a payroll (historical integrity)', async () => {
    mockPrisma.attendance.findFirst.mockResolvedValue({
      id: 'att-1',
      payrollDetailId: 'det-1',
    });

    await expect(
      attendanceService.update(
        'att-1',
        { dailyWage: '200000' },
        director,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('filters payroll list and computes backend summary accurately', async () => {
    mockPrisma.payroll.findMany.mockResolvedValueOnce([
      {
        id: 'pay-1',
        details: [
          {
            workerId: 'w-1',
            totalWorkDays: 5,
            totalWage: '750000.00',
            totalOvertime: '100000.00',
            totalAmount: '850000.00',
          },
          {
            workerId: 'w-2',
            totalWorkDays: 4,
            totalWage: '600000.00',
            totalOvertime: '0.00',
            totalAmount: '600000.00',
          },
        ],
      },
    ]);

    const summary = await service.getSummary(director, {
      projectId: '00000000-0000-0000-0000-000000000001',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });

    expect(summary).toEqual({
      payrollCount: 1,
      totalPayroll: 1450000,
      workerCount: 2,
      totalWorkDays: 9,
      totalWage: 1350000,
      totalOvertime: 100000,
    });
  });

  it('returns payroll detail with backend-computed summary', async () => {
    mockPrisma.payroll.findFirst.mockResolvedValue({
      id: 'pay-1',
      project: { id: 'p-1', name: 'Taman' },
      details: [
        {
          id: 'det-1',
          workerId: 'w-1',
          totalWorkDays: 3,
          totalWage: '450000.00',
          totalOvertime: '50000.00',
          totalAmount: '500000.00',
        },
      ],
    });

    const detail = await service.findOne('pay-1', director);
    expect(detail.summary).toEqual({
      workerCount: 1,
      totalWorkDays: 3,
      totalWage: 450000,
      totalOvertime: 50000,
      totalAmount: 500000,
    });
  });
});
