import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import {
  AttendanceStatus,
  ProjectStatus,
} from '../generated/prisma/enums.js';

import { CreateDailyAttendanceDto } from './dto/create-daily-attendance.dto.js';
import { UpdateAttendanceDto } from './dto/update-attendance.dto.js';
import { DailyReportCompletenessService } from '../daily-reports/daily-report-completeness.service.js';

interface AuthUser {
  sub: string;
  role: string;
}

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly completeness?: DailyReportCompletenessService) {}

  private async verifyProjectAccess(
    projectId: string,
    user: AuthUser,
  ) {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { supervisorId: user.sub }),
      },
      select: { id: true, status: true },
    });

    if (!project) {
      throw new NotFoundException(
        'Proyek tidak ditemukan atau tidak memiliki akses',
      );
    }

    return project;
  }

  private validateAmounts(
    status: AttendanceStatus,
    dailyWage: string,
    overtimeHours: string,
    overtimeAmount: string,
  ) {
    const values = [
      dailyWage,
      overtimeHours,
      overtimeAmount,
    ];

    if (values.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)) {
      throw new BadRequestException(
        'Nominal upah dan lembur tidak boleh negatif',
      );
    }

    if (
      status !== AttendanceStatus.PRESENT &&
      values.some((value) => Number(value) !== 0)
    ) {
      throw new BadRequestException(
        'Pekerja yang tidak hadir tidak boleh memiliki upah atau lembur',
      );
    }
  }

  async createDaily(dto: CreateDailyAttendanceDto, user: AuthUser) {
    const project = await this.verifyProjectAccess(dto.projectId, user);
    if (project.status === ProjectStatus.COMPLETED) {
      throw new BadRequestException(
        'Proyek sudah selesai (COMPLETED). Presensi baru tidak dapat ditambahkan.',
      );
    }

    const workerIds = dto.records.map((record) => record.workerId);

    if (new Set(workerIds).size !== workerIds.length) {
      throw new BadRequestException(
        'Pekerja yang sama tidak boleh dimasukkan dua kali',
      );
    }

    for (const record of dto.records) {
      this.validateAmounts(
        record.status,
        record.dailyWage,
        record.overtimeHours,
        record.overtimeAmount,
      );
    }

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

    const date = new Date(`${dto.date}T00:00:00.000Z`);

    try {
      return await this.prisma.$transaction(async (tx) => {
        await tx.attendance.createMany({
          data: dto.records.map((record) => ({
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
        await this.completeness?.invalidate(tx, dto.projectId, date, 'attendance');

        return tx.attendance.findMany({
          where: {
            projectId: dto.projectId,
            date,
          },
          include: {
            worker: {
              select: {
                id: true,
                name: true,
                phone: true,
              },
            },
          },
          orderBy: {
            createdAt: 'asc',
          },
        });
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Presensi pekerja pada proyek dan tanggal tersebut sudah ada',
        );
      }

      throw error;
    }
  }

  async findAll(
    user: AuthUser,
    projectId?: string,
    date?: string,
  ) {
    if (projectId) {
      await this.verifyProjectAccess(projectId, user);
    }

    return this.prisma.attendance.findMany({
      where: {
        ...(user.role === 'DIRECTOR'
          ? {}
          : { project: { supervisorId: user.sub } }),
        ...(projectId ? { projectId } : {}),
        ...(date
          ? { date: new Date(`${date}T00:00:00.000Z`) }
          : {}),
      },
      include: {
        worker: {
          select: {
            id: true,
            name: true,
          },
        },
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { date: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async findOne(id: string, user: AuthUser) {
    const attendance = await this.prisma.attendance.findFirst({
      where: {
        id,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { project: { supervisorId: user.sub } }),
      },
      include: {
        worker: true,
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!attendance) {
      throw new NotFoundException('Data presensi tidak ditemukan');
    }

    return attendance;
  }

  async update(
    id: string,
    dto: UpdateAttendanceDto,
    user: AuthUser,
  ) {
    const attendance = await this.prisma.attendance.findFirst({
      where: {
        id,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { project: { supervisorId: user.sub } }),
      },
      include: {
        project: { select: { status: true } },
      },
    });

    if (!attendance) {
      throw new NotFoundException('Data presensi tidak ditemukan');
    }

    if (attendance.project?.status === ProjectStatus.COMPLETED) {
      throw new BadRequestException(
        'Proyek sudah selesai (COMPLETED). Presensi tidak dapat diubah.',
      );
    }

    if (attendance.payrollDetailId) {
      throw new BadRequestException(
        'Presensi sudah masuk payroll dan tidak dapat diubah',
      );
    }

    const status = dto.status ?? attendance.status;
    const dailyWage = dto.dailyWage ?? attendance.dailyWage.toString();
    const overtimeHours = dto.overtimeHours ?? attendance.overtimeHours.toString();
    const overtimeAmount = dto.overtimeAmount ?? attendance.overtimeAmount.toString();

    this.validateAmounts(
      status,
      dailyWage,
      overtimeHours,
      overtimeAmount,
    );

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.attendance.update({
        where: { id },
        data: {
        ...(dto.status !== undefined && { status: dto.status }),
        ...(dto.jobTitle !== undefined && { jobTitle: dto.jobTitle }),
        ...(dto.dailyWage !== undefined && { dailyWage: dto.dailyWage }),
        ...(dto.overtimeHours !== undefined && {
          overtimeHours: dto.overtimeHours,
        }),
        ...(dto.overtimeAmount !== undefined && {
          overtimeAmount: dto.overtimeAmount,
        }),
        },
        include: {
          worker: { select: { id: true, name: true } },
          },
      });
      await this.completeness?.invalidate(tx, attendance.projectId, attendance.date, 'attendance');
      return updated;
    });
  }
}
