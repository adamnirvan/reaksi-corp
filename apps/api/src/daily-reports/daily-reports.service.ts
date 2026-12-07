import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { AttendanceStatus } from '../generated/prisma/enums.js';

import { CreateDailyReportDto } from './dto/create-daily-report.dto.js';

interface AuthUser {
  sub: string;
  role: string;
}

@Injectable()
export class DailyReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateDailyReportDto, user: AuthUser) {
    const attendances = dto.attendances ?? [];
    const expenses = dto.expenses ?? [];

    // Minimal harus ada presensi atau pengeluaran.
    if (attendances.length === 0 && expenses.length === 0) {
      throw new BadRequestException(
        'Laporan harus memiliki minimal satu presensi atau pengeluaran',
      );
    }

    const date = new Date(`${dto.date}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dto.date
    ) {
      throw new BadRequestException('Tanggal laporan tidak valid');
    }

    // Pastikan proyek tersedia dan user memiliki akses.
    const project = await this.prisma.project.findFirst({
      where: {
        id: dto.projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    // Validasi duplikasi pekerja dalam satu request.
    const workerIds = attendances.map((item) => item.workerId);

    if (new Set(workerIds).size !== workerIds.length) {
      throw new BadRequestException(
        'Pekerja yang sama tidak boleh dimasukkan dua kali',
      );
    }

    // Validasi presensi dan nominal upah.
    for (const record of attendances) {
      const values = [
        record.dailyWage,
        record.overtimeHours,
        record.overtimeAmount,
      ];

      if (
        values.some(
          (value) =>
            !Number.isFinite(Number(value)) ||
            Number(value) < 0,
        )
      ) {
        throw new BadRequestException(
          'Nominal upah dan lembur tidak boleh negatif',
        );
      }

      if (
        record.status !== AttendanceStatus.PRESENT &&
        values.some((value) => Number(value) !== 0)
      ) {
        throw new BadRequestException(
          'Pekerja yang tidak hadir tidak boleh memiliki upah atau lembur',
        );
      }
    }

    // Validasi nominal pengeluaran.
    for (const record of expenses) {
      const amount = Number(record.amount);

      if (!Number.isFinite(amount) || amount <= 0) {
        throw new BadRequestException(
          'Nominal pengeluaran harus lebih besar dari nol',
        );
      }
    }

    // Pastikan semua pekerja tersedia dan aktif.
    if (workerIds.length > 0) {
      const workers = await this.prisma.worker.findMany({
        where: {
          id: { in: workerIds },
          isActive: true,
        },
        select: { id: true },
      });

      if (workers.length !== workerIds.length) {
        throw new BadRequestException(
          'Terdapat pekerja yang tidak ditemukan atau sudah tidak aktif',
        );
      }
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        // Simpan seluruh presensi.
        if (attendances.length > 0) {
          await tx.attendance.createMany({
            data: attendances.map((record) => ({
              date,
              projectId: dto.projectId,
              workerId: record.workerId,
              status: record.status,
              jobTitle: record.jobTitle,
              dailyWage: record.dailyWage,
              overtimeHours: record.overtimeHours,
              overtimeAmount: record.overtimeAmount,
              createdById: user.sub,
            })),
          });
        }

        // Simpan seluruh pengeluaran.
        if (expenses.length > 0) {
          await tx.expense.createMany({
            data: expenses.map((record) => ({
              date,
              projectId: dto.projectId,
              category: record.category,
              description: record.description,
              amount: record.amount,
              createdById: user.sub,
            })),
          });
        }
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Sebagian pekerja sudah memiliki presensi pada proyek dan tanggal tersebut',
        );
      }

      throw error;
    }

    // Hitung ringkasan berdasarkan data yang dikirim.
    const totalWages = attendances.reduce(
      (sum, item) => sum + Number(item.dailyWage),
      0,
    );

    const totalOvertime = attendances.reduce(
      (sum, item) => sum + Number(item.overtimeAmount),
      0,
    );

    const totalExpenseAmount = expenses.reduce(
      (sum, item) => sum + Number(item.amount),
      0,
    );

    return {
      message: 'Laporan harian berhasil disimpan',
      projectId: dto.projectId,
      date: dto.date,
      summary: {
        totalWorkers: attendances.length,
        totalExpenses: expenses.length,
        totalWages: Number(totalWages.toFixed(2)),
        totalOvertime: Number(totalOvertime.toFixed(2)),
        totalExpenseAmount: Number(
          totalExpenseAmount.toFixed(2),
        ),
      },
    };
  }
}
