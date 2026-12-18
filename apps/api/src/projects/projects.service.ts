import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectStatus } from '../generated/prisma/enums.js';
import { CreateProjectDto } from './dto/create-project.dto.js';

export function todayUtcDate(): Date {
  const iso = new Date().toISOString().slice(0, 10);
  return new Date(`${iso}T00:00:00.000Z`);
}

export function addCalendarMonthsUtc(date: Date, months: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const targetMonthTotal = month + months;
  const targetYear = year + Math.floor(targetMonthTotal / 12);
  const targetMonth = ((targetMonthTotal % 12) + 12) % 12;

  // Clamp ke hari terakhir bulan tujuan agar kasus akhir bulan (mis. 30 Nov + 3 bln -> 28 Feb) konsisten
  const daysInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(Date.UTC(targetYear, targetMonth, clampedDay));
}

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProjectDto) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (startDate > endDate) {
      throw new BadRequestException(
        'Tanggal selesai tidak boleh sebelum tanggal mulai',
      );
    }

    const supervisor = await this.prisma.user.findFirst({
      where: {
        email: dto.supervisorEmail,
        role: 'SUPERVISOR',
      },
      select: {
        id: true,
      },
    });

    if (!supervisor) {
      throw new NotFoundException('Supervisor tidak ditemukan');
    }

    return this.prisma.project.create({
      data: {
        name: dto.name,
        description: dto.description,
        startDate,
        endDate,
        contractValue: dto.contractValue,
        initialCapital: dto.initialCapital,
        supervisorId: supervisor.id,
      },
      include: {
        supervisor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  async findAll(user: { sub: string; role: string }) {
    return this.prisma.project.findMany({
      where:
        user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub },
      include: {
        supervisor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async findOne(id: string, user: { sub: string; role: string }) {
    const project = await this.prisma.project.findFirst({
      where: {
        id,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      include: {
        supervisor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!project) {
      throw new NotFoundException('Proyek tidak ditemukan');
    }

    return project;
  }

  async remove(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!project) {
      throw new NotFoundException('Proyek tidak ditemukan');
    }

    try {
      await this.prisma.project.delete({
        where: { id },
      });
      return { message: 'Proyek berhasil dihapus', id };
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'Proyek tidak dapat dihapus karena sudah memiliki data presensi, pengeluaran, payroll, atau pembayaran',
        );
      }

      throw error;
    }
  }

  async startRetention(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        warrantyDuration: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Proyek tidak ditemukan');
    }

    if (project.status !== ProjectStatus.ACTIVE) {
      throw new BadRequestException(
        `Proyek berstatus ${project.status} tidak dapat memulai masa retensi`,
      );
    }

    const startedAt = todayUtcDate();
    const endsAt = addCalendarMonthsUtc(startedAt, project.warrantyDuration);

    return this.prisma.project.update({
      where: { id },
      data: {
        status: ProjectStatus.RETENTION,
        retentionStartedAt: startedAt,
        retentionEndsAt: endsAt,
      },
      include: {
        supervisor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }

  async complete(id: string) {
    const project = await this.prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        retentionEndsAt: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Proyek tidak ditemukan');
    }

    if (project.status !== ProjectStatus.RETENTION) {
      throw new BadRequestException(
        `Proyek berstatus ${project.status} tidak dapat diselesaikan. Harus melalui masa RETENTION terlebih dahulu.`,
      );
    }

    const today = todayUtcDate();
    if (!project.retentionEndsAt || today < project.retentionEndsAt) {
      const endsStr = project.retentionEndsAt
        ? project.retentionEndsAt.toISOString().slice(0, 10)
        : '-';
      throw new BadRequestException(
        `Masa retensi belum berakhir (berakhir pada ${endsStr})`,
      );
    }

    return this.prisma.project.update({
      where: { id },
      data: {
        status: ProjectStatus.COMPLETED,
        completedAt: today,
      },
      include: {
        supervisor: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
  }
}
