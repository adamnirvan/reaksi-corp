
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { ProjectPaymentType } from '../generated/prisma/enums.js';

import { CreateProjectPaymentDto } from './dto/create-project-payment.dto.js';

interface AuthUser {
  sub: string;
  role: string;
}

// Mengubah nominal desimal menjadi satuan terkecil (2 angka desimal).
// Contoh: "150000.50" menjadi 15000050n.
function toCents(value: string): bigint {
  const normalized = String(value).trim();
  const match = normalized.match(/^(\d+)(?:\.(\d{1,2}))?$/);

  if (!match) {
    throw new BadRequestException(
      'Nominal harus berupa angka dengan maksimal 2 angka desimal',
    );
  }

  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? '').padEnd(2, '0'));

  return whole * 100n + fraction;
}

// Menghitung persentase dengan pembulatan ke dua angka desimal.
function calculatePercentage(
  amountInCents: bigint,
  percentage: string,
): bigint {
  const percentageInBasisPoints = toCents(percentage);

  // Contoh 10.00% = 1000 basis points.
  const numerator = amountInCents * percentageInBasisPoints;
  const denominator = 10000n;

  return (numerator + denominator / 2n) / denominator;
}

function formatCents(value: bigint): string {
  const sign = value < 0n ? '-' : '';
  const absolute = value < 0n ? -value : value;

  const whole = absolute / 100n;
  const fraction = (absolute % 100n).toString().padStart(2, '0');

  return `${sign}${whole}.${fraction}`;
}

@Injectable()
export class ProjectPaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProjectPaymentDto, user: AuthUser) {
    const amountInCents = toCents(dto.amount);

    if (amountInCents <= 0n) {
      throw new BadRequestException(
        'Nominal penerimaan harus lebih besar dari nol',
      );
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    if (!dateRegex.test(dto.receivedAt)) {
      throw new BadRequestException(
        'Format tanggal harus YYYY-MM-DD',
      );
    }

    const receivedAt = new Date(
      `${dto.receivedAt}T00:00:00.000Z`,
    );

    if (
      Number.isNaN(receivedAt.getTime()) ||
      receivedAt.toISOString().slice(0, 10) !== dto.receivedAt
    ) {
      throw new BadRequestException(
        'Tanggal penerimaan tidak valid',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const project = await tx.project.findUnique({
          where: {
            id: dto.projectId,
          },
          select: {
            id: true,
            name: true,
            contractValue: true,
            retentionRate: true,
          },
        });

        if (!project) {
          throw new NotFoundException('Proyek tidak ditemukan');
        }

        const existingPayment = await tx.projectPayment.findFirst({
          where: {
            projectId: dto.projectId,
            type: dto.type,
          },
        });

        if (existingPayment) {
          throw new ConflictException(
            `Pencatatan pembayaran ${dto.type} untuk proyek ini sudah ada`,
          );
        }

        if (dto.type === ProjectPaymentType.RETENTION) {
          const initialPayment = await tx.projectPayment.findFirst({
            where: {
              projectId: dto.projectId,
              type: ProjectPaymentType.INITIAL,
            },
          });

          if (!initialPayment) {
            throw new BadRequestException(
              'Pembayaran awal harus dicatat sebelum pencairan retensi',
            );
          }

          if (receivedAt < initialPayment.receivedAt) {
            throw new BadRequestException(
              'Tanggal pencairan retensi tidak boleh sebelum pembayaran awal',
            );
          }
        }

        // Target INITIAL = 90% nilai kontrak.
        // Target RETENTION = retentionRate proyek.
        const contractValueInCents = toCents(
          project.contractValue.toString(),
        );

        const expectedAmountInCents =
          dto.type === ProjectPaymentType.INITIAL
            ? calculatePercentage(
                contractValueInCents,
                '90.00',
              )
            : calculatePercentage(
                contractValueInCents,
                project.retentionRate.toString(),
              );

        const differenceInCents =
          amountInCents - expectedAmountInCents;

        const payment = await tx.projectPayment.create({
          data: {
            projectId: dto.projectId,
            type: dto.type,
            amount: dto.amount,
            receivedAt,
            description: dto.description,
          },
          include: {
            project: {
              select: {
                id: true,
                name: true,
                contractValue: true,
                retentionRate: true,
              },
            },
          },
        });

        return {
          ...payment,
          expectedAmount: formatCents(expectedAmountInCents),
          difference: formatCents(differenceInCents),
          matchesExpected: differenceInCents === 0n,
        };
      });
    } catch (error: unknown) {
      // P2002: unique constraint violation.
      // Menangani request bersamaan yang mencoba membuat pembayaran sama.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          `Pencatatan pembayaran ${dto.type} untuk proyek ini sudah ada`,
        );
      }

      throw error;
    }
  }

  async findAll(user: AuthUser) {
    return this.prisma.projectPayment.findMany({
      where: {
        ...(user.role === 'DIRECTOR'
          ? {}
          : {
              project: {
                supervisorId: user.sub,
              },
            }),
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        receivedAt: 'desc',
      },
    });
  }

  async findOne(id: string, user: AuthUser) {
    const payment = await this.prisma.projectPayment.findFirst({
      where: {
        id,
        ...(user.role === 'DIRECTOR'
          ? {}
          : {
              project: {
                supervisorId: user.sub,
              },
            }),
      },
      include: {
        project: {
          select: {
            id: true,
            name: true,
            contractValue: true,
            retentionRate: true,
            warrantyDuration: true,
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException(
        'Pembayaran proyek tidak ditemukan',
      );
    }

    return payment;
  }
}
