import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';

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
}
