import { describe, expect, it } from 'vitest';
import { addCalendarMonthsUtc } from './projects.service.js';

describe('addCalendarMonthsUtc', () => {
  it('adds calendar months accurately and clamps end-of-month dates', () => {
    const start1 = new Date('2026-11-30T00:00:00.000Z');
    expect(addCalendarMonthsUtc(start1, 3).toISOString().slice(0, 10)).toBe(
      '2027-02-28',
    );

    const start2 = new Date('2024-01-31T00:00:00.000Z');
    expect(addCalendarMonthsUtc(start2, 1).toISOString().slice(0, 10)).toBe(
      '2024-02-29',
    );

    const start3 = new Date('2026-12-17T00:00:00.000Z');
    expect(addCalendarMonthsUtc(start3, 3).toISOString().slice(0, 10)).toBe(
      '2027-03-17',
    );
  });
});
