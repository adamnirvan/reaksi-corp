import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectStatus } from '../generated/prisma/enums.js';

import { CreateDailyExpenseDto } from './dto/create-daily-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';
import { DailyReportCompletenessService } from '../daily-reports/daily-report-completeness.service.js';

interface AuthUser {
  sub: string;
  role: string;
}

@Injectable()
export class ExpensesService {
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

  private validateAmount(amount: string) {
    const value = Number(amount);

    if (!Number.isFinite(value) || value <= 0) {
      throw new BadRequestException(
        'Nominal pengeluaran harus lebih besar dari nol',
      );
    }
  }

  async createDaily(
    dto: CreateDailyExpenseDto,
    user: AuthUser,
  ) {
    const project = await this.verifyProjectAccess(dto.projectId, user);
    if (project.status === ProjectStatus.COMPLETED) {
      throw new BadRequestException(
        'Proyek sudah selesai (COMPLETED). Pengeluaran baru tidak dapat ditambahkan.',
      );
    }

    dto.records.forEach((record) => {
      this.validateAmount(record.amount);
    });

    const date = new Date(`${dto.date}T00:00:00.000Z`);

    return this.prisma.$transaction(async (tx) => {
      await tx.expense.createMany({
        data: dto.records.map((record) => ({
          date,
          projectId: dto.projectId,
          category: record.category,
          description: record.description,
          amount: record.amount,
          createdById: user.sub,
        })),
      });
      await this.completeness?.invalidate(tx, dto.projectId, date, 'expenses');

      return tx.expense.findMany({
        where: {
          projectId: dto.projectId,
          date,
        },
        orderBy: {
          createdAt: 'asc',
        },
      });
    });
  }

  async findAll(
    user: AuthUser,
    projectId?: string,
    date?: string,
  ) {
    if (projectId) {
      await this.verifyProjectAccess(projectId, user);
    }

    return this.prisma.expense.findMany({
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
    const expense = await this.prisma.expense.findFirst({
      where: {
        id,
        ...(user.role === 'DIRECTOR'
          ? {}
          : { project: { supervisorId: user.sub } }),
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!expense) {
      throw new NotFoundException(
        'Data pengeluaran tidak ditemukan',
      );
    }

    return expense;
  }

  async update(
    id: string,
    dto: UpdateExpenseDto,
    user: AuthUser,
  ) {
    const expense = await this.prisma.expense.findFirst({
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

    if (!expense) {
      throw new NotFoundException(
        'Data pengeluaran tidak ditemukan',
      );
    }

    if (expense.project?.status === ProjectStatus.COMPLETED) {
      throw new BadRequestException(
        'Proyek sudah selesai (COMPLETED). Pengeluaran tidak dapat diubah.',
      );
    }

    if (dto.amount !== undefined) {
      this.validateAmount(dto.amount);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.expense.update({
        where: { id },
        data: {
        ...(dto.category !== undefined && {
          category: dto.category,
        }),
        ...(dto.description !== undefined && {
          description: dto.description,
        }),
        ...(dto.amount !== undefined && {
          amount: dto.amount,
        }),
        },
        include: {
          project: { select: { id: true, name: true } },
          },
      });
      await this.completeness?.invalidate(tx, expense.projectId, expense.date, 'expenses');
      return updated;
    });
  }
}
