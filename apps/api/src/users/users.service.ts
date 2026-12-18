import {
  ConflictException,
  Injectable,
} from '@nestjs/common';
import * as argon2 from 'argon2';

import { PrismaService } from '../prisma/prisma.service.js';
import { CreateSupervisorDto } from './dto/create-supervisor.dto.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAllSupervisors() {
    return this.prisma.user.findMany({
      where: { role: 'SUPERVISOR' },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
      orderBy: { name: 'asc' },
    });
  }

  async createSupervisor(dto: CreateSupervisorDto) {
    const hashedPassword = await argon2.hash(dto.password);
    const email = dto.email.trim().toLowerCase();

    try {
      return await this.prisma.user.create({
        data: {
          name: dto.name.trim(),
          email,
          password: hashedPassword,
          role: 'SUPERVISOR',
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email sudah digunakan');
      }

      throw error;
    }
  }
}