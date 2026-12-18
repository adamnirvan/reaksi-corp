import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateWorkerDto } from './dto/create-worker.dto.js';
import { UpdateWorkerDto } from './dto/update-worker.dto.js';

@Injectable()
export class WorkersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateWorkerDto) {
    return this.prisma.worker.create({
      data: {
        name: dto.name,
        phone: dto.phone,
        defaultJobTitle: dto.defaultJobTitle,
        defaultDailyWage: dto.defaultDailyWage ?? 0,
      },
    });
  }

  async findAll(user: { role: string }) {
    return this.prisma.worker.findMany({
      where: user.role === 'DIRECTOR'
        ? {}
        : { isActive: true },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async update(id: string, dto: UpdateWorkerDto) {
    try {
      return await this.prisma.worker.update({
        where: { id },
        data: {
          ...(dto.name !== undefined && { name: dto.name }),
          ...(dto.phone !== undefined && { phone: dto.phone }),
          ...(dto.defaultJobTitle !== undefined && {
            defaultJobTitle: dto.defaultJobTitle,
          }),
          ...(dto.defaultDailyWage !== undefined && {
            defaultDailyWage: dto.defaultDailyWage,
          }),
          ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        },
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Pekerja tidak ditemukan');
      }

      throw error;
    }
  }
}
