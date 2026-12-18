import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CashflowService } from './cashflow.service.js';

describe('CashflowService Payroll vs Expense Integrity', () => {
  const mockPrisma = {
    project: { findFirst: vi.fn() },
    projectPayment: { findMany: vi.fn() },
    expense: { findMany: vi.fn() },
    payrollDetail: { findMany: vi.fn() },
  };

  let service: CashflowService;
  const director = { sub: 'dir-1', role: 'DIRECTOR' };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new CashflowService(mockPrisma as never);
    mockPrisma.project.findFirst.mockResolvedValue({
      id: 'proj-1',
      name: 'Taman',
      contractValue: '200000000.00',
      initialCapital: '150000000.00',
    });
  });

  it('does not reduce cash balance when payroll is generated (UNPAID) without Expense', async () => {
    mockPrisma.projectPayment.findMany.mockResolvedValue([]);
    mockPrisma.expense.findMany.mockResolvedValue([]);
    mockPrisma.payrollDetail.findMany.mockResolvedValueOnce([
      { id: 'det-1', totalAmount: '10000000.00' },
    ]); // unpaidPayroll

    const res = await service.getProjectCashflow(
      'proj-1',
      { startDate: '2026-12-01', endDate: '2026-12-31' },
      director,
    );

    expect(res.summary.totalExpenses).toBe('0.00');
    expect(res.summary.closingBalance).toBe('150000000.00');
    expect(res.summary.unpaidPayroll).toBe('10000000.00');
  });

  it('reduces cash balance exactly once when cash wage Expense is recorded', async () => {
    mockPrisma.projectPayment.findMany.mockResolvedValue([]);
    mockPrisma.expense.findMany
      .mockResolvedValueOnce([]) // previousExpenses
      .mockResolvedValueOnce([
        {
          id: 'exp-1',
          date: new Date('2026-12-10T00:00:00.000Z'),
          category: 'OPERATIONAL',
          description: 'Pembayaran tunai upah pekerja',
          amount: '10000000.00',
        },
      ]); // periodExpenses
    mockPrisma.payrollDetail.findMany.mockResolvedValueOnce([
      { id: 'det-1', totalAmount: '10000000.00' },
    ]); // unpaidPayroll

    const res = await service.getProjectCashflow(
      'proj-1',
      { startDate: '2026-12-01', endDate: '2026-12-31' },
      director,
    );

    expect(res.summary.totalExpenses).toBe('10000000.00');
    expect(res.summary.closingBalance).toBe('140000000.00');
  });
});
