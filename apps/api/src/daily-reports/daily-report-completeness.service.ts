import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export type ReportSection = 'attendance' | 'expenses';

function parseDay(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('Tanggal laporan tidak valid');
  }
  return date;
}

@Injectable()
export class DailyReportCompletenessService {
  constructor(private readonly prisma: PrismaService) {}

  async confirm(projectId: string, day: string, section: ReportSection, user: { sub: string; role: string }) {
    if (user.role !== 'SUPERVISOR') throw new ForbiddenException('Hanya Supervisor yang dapat mengonfirmasi laporan.');
    const date = parseDay(day);
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, supervisorId: user.sub },
      select: { id: true, startDate: true, endDate: true, status: true },
    });
    if (!project) throw new NotFoundException('Proyek tidak ditemukan atau bukan tanggung jawab Supervisor ini.');
    if (project.status === 'COMPLETED') {
      throw new BadRequestException('Proyek sudah selesai (COMPLETED). Konfirmasi laporan tidak dapat diubah.');
    }
    if (date < project.startDate || date > project.endDate) throw new BadRequestException('Tanggal harus berada dalam periode proyek.');

    const timestamp = new Date();
    return this.prisma.dailyReport.upsert({
      where: { projectId_date: { projectId, date } },
      create: section === 'attendance'
        ? { projectId, date, attendanceConfirmedAt: timestamp, attendanceConfirmedById: user.sub }
        : { projectId, date, expensesConfirmedAt: timestamp, expensesConfirmedById: user.sub },
      update: section === 'attendance'
        ? { attendanceConfirmedAt: timestamp, attendanceConfirmedById: user.sub }
        : { expensesConfirmedAt: timestamp, expensesConfirmedById: user.sub },
    });
  }

  async getStatus(projectId: string, from: string, to: string, user: { sub: string; role: string }) {
    const start = parseDay(from);
    const end = parseDay(to);
    if (start > end) throw new BadRequestException('from tidak boleh melewati to');
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        ...(user.role === 'DIRECTOR' ? {} : { supervisorId: user.sub }),
      },
      select: { id: true },
    });
    if (!project) throw new NotFoundException('Proyek tidak ditemukan atau tidak memiliki akses');
    const reports = await this.prisma.dailyReport.findMany({
      where: { projectId, date: { gte: start, lte: end } },
      select: { date: true, attendanceConfirmedAt: true, expensesConfirmedAt: true },
      orderBy: { date: 'asc' },
    });
    const byDate = new Map(reports.map((report) => [report.date.toISOString().slice(0, 10), report]));
    const days = [];
    for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      const date = cursor.toISOString().slice(0, 10);
      const report = byDate.get(date);
      const attendanceConfirmed = Boolean(report?.attendanceConfirmedAt);
      const expensesConfirmed = Boolean(report?.expensesConfirmedAt);
      const missingSections = [
        ...(!attendanceConfirmed ? ['attendance'] : []),
        ...(!expensesConfirmed ? ['expenses'] : []),
      ];
      days.push({ date, attendanceConfirmed, expensesConfirmed, complete: missingSections.length === 0, missingSections });
    }
    return { projectId, days };
  }

  async invalidate(tx: Prisma.TransactionClient, projectId: string, date: Date, section: ReportSection) {
    const values = section === 'attendance'
      ? { attendanceConfirmedAt: null, attendanceConfirmedById: null }
      : { expensesConfirmedAt: null, expensesConfirmedById: null };
    await tx.dailyReport.upsert({
      where: { projectId_date: { projectId, date } },
      create: { projectId, date },
      update: values,
    });
  }
}
