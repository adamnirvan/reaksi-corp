import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { UpdateProjectDto } from './dto/update-project.dto.js';

const projectSupervisorSelect = {
  supervisor: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} as const;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private async findSupervisorByEmail(email: string) {
    const normalized = email.trim();
    const supervisor = await this.prisma.user.findFirst({
      where: {
        email: {
          equals: normalized,
          mode: 'insensitive',
        },
        role: 'SUPERVISOR',
      },
      select: {
        id: true,
      },
    });

    if (!supervisor) {
      throw new NotFoundException(
        `Supervisor dengan email "${normalized}" tidak ditemukan`,
      );
    }

    return supervisor;
  }

  async create(dto: CreateProjectDto) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    if (startDate > endDate) {
      throw new BadRequestException(
        'Tanggal selesai tidak boleh sebelum tanggal mulai',
      );
    }

    const supervisor = await this.findSupervisorByEmail(dto.supervisorEmail);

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
      include: projectSupervisorSelect,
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

  async update(id: string, dto: UpdateProjectDto) {
    const existing = await this.prisma.project.findUnique({
      where: { id },
      select: {
        id: true,
        startDate: true,
        endDate: true,
      },
    });

    if (!existing) {
      throw new NotFoundException('Proyek tidak ditemukan');
    }

    const nextStartDate =
      dto.startDate !== undefined ? new Date(dto.startDate) : existing.startDate;
    const nextEndDate =
      dto.endDate !== undefined ? new Date(dto.endDate) : existing.endDate;

    if (nextStartDate > nextEndDate) {
      throw new BadRequestException(
        'Tanggal selesai tidak boleh sebelum tanggal mulai',
      );
    }

    let supervisorId: string | undefined;
    if (dto.supervisorEmail !== undefined) {
      const supervisor = await this.findSupervisorByEmail(dto.supervisorEmail);
      supervisorId = supervisor.id;
    }

    return this.prisma.project.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.startDate !== undefined && { startDate: nextStartDate }),
        ...(dto.endDate !== undefined && { endDate: nextEndDate }),
        ...(dto.contractValue !== undefined && {
          contractValue: dto.contractValue,
        }),
        ...(dto.initialCapital !== undefined && {
          initialCapital: dto.initialCapital,
        }),
        ...(dto.retentionRate !== undefined && {
          retentionRate: dto.retentionRate,
        }),
        ...(dto.warrantyDuration !== undefined && {
          warrantyDuration: dto.warrantyDuration,
        }),
        ...(supervisorId !== undefined && { supervisorId }),
      },
      include: projectSupervisorSelect,
    });
  }
}
