import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { AttendanceStatus } from '../generated/prisma/enums.js';

import { CreatePayrollDto } from './dto/create-payroll.dto.js';
import { PayrollQueryDto } from './dto/payroll-query.dto.js';

interface AuthUser {
  sub: string;
  role: string;
}

function parseStrictIsoDate(value: string, fieldName: string): Date {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(value)) {
    throw new BadRequestException(
      `Format ${fieldName} harus YYYY-MM-DD`,
    );
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${fieldName} tidak valid`);
  }
  return date;
}

function computeDetailsSummary(
  details: Array<{
    workerId: string;
    totalWorkDays: number;
    totalWage: unknown;
    totalOvertime: unknown;
    totalAmount: unknown;
  }>,
) {
  let totalWorkDays = 0;
  let totalWageCents = 0;
  let totalOvertimeCents = 0;
  let totalAmountCents = 0;
  const workerIds = new Set<string>();

  for (const item of details) {
    workerIds.add(item.workerId);
    totalWorkDays += item.totalWorkDays;
    totalWageCents += Math.round(Number(item.totalWage) * 100);
    totalOvertimeCents += Math.round(Number(item.totalOvertime) * 100);
    totalAmountCents += Math.round(Number(item.totalAmount) * 100);
  }

  return {
    workerCount: workerIds.size,
    totalWorkDays,
    totalWage: Number((totalWageCents / 100).toFixed(2)),
    totalOvertime: Number((totalOvertimeCents / 100).toFixed(2)),
    totalAmount: Number((totalAmountCents / 100).toFixed(2)),
  };
}

@Injectable()
export class PayrollService {
  constructor(private readonly prisma: PrismaService) {}

  // =====================================
  // CREATE PAYROLL
  // =====================================

  async create(dto: CreatePayrollDto, user: AuthUser) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    if (
      !dateRegex.test(dto.startDate) ||
      !dateRegex.test(dto.endDate)
    ) {
      throw new BadRequestException(
        'Format tanggal harus YYYY-MM-DD',
      );
    }

    const startDate = new Date(
      `${dto.startDate}T00:00:00.000Z`,
    );

    const endDate = new Date(
      `${dto.endDate}T00:00:00.000Z`,
    );

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      startDate.toISOString().slice(0, 10) !== dto.startDate ||
      endDate.toISOString().slice(0, 10) !== dto.endDate
    ) {
      throw new BadRequestException('Tanggal tidak valid');
    }

    if (startDate > endDate) {
      throw new BadRequestException(
        'Tanggal akhir tidak boleh sebelum tanggal mulai',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        // 1. Validasi proyek dan akses pengguna.
        const project = await tx.project.findFirst({
          where: {
            id: dto.projectId,
            ...(user.role === 'DIRECTOR'
              ? {}
              : { supervisorId: user.sub }),
          },
          select: {
            id: true,
            name: true,
          },
        });

        if (!project) {
          throw new NotFoundException(
            'Proyek tidak ditemukan atau tidak memiliki akses',
          );
        }

        // Kunci baris Project selama transaksi agar request bersamaan untuk proyek yang sama diproses berurutan.
        if (typeof tx.$queryRaw === 'function') {
          await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${dto.projectId} FOR UPDATE`;
        }

        // 1b. Cek duplikasi atau tumpang tindih periode payroll untuk proyek ini.
        const existingOverlap = await tx.payroll.findFirst({
          where: {
            projectId: dto.projectId,
            startDate: { lte: endDate },
            endDate: { gte: startDate },
          },
          select: { id: true },
        });

        if (existingOverlap) {
          throw new ConflictException(
            'Payroll untuk proyek dan periode yang sama atau tumpang tindih sudah dibuat',
          );
        }

        // 2. Ambil presensi yang belum masuk payroll.
        const attendances = await tx.attendance.findMany({
          where: {
            projectId: dto.projectId,
            date: {
              gte: startDate,
              lte: endDate,
            },
            status: AttendanceStatus.PRESENT,
            payrollDetailId: null,
          },
          include: {
            worker: {
              select: {
                id: true,
                name: true,
              },
            },
          },
          orderBy: {
            date: 'asc',
          },
        });

        if (attendances.length === 0) {
          throw new BadRequestException(
            'Tidak ada presensi yang belum masuk payroll pada periode tersebut',
          );
        }

        // 3. Kelompokkan presensi berdasarkan pekerja.
        const grouped = new Map<
          string,
          {
            workerId: string;
            attendanceIds: string[];
            totalWorkDays: number;
            totalWageCents: number;
            totalOvertimeCents: number;
          }
        >();

        const toCents = (value: unknown): number => {
          const amount = Number(value);

          if (!Number.isFinite(amount) || amount < 0) {
            throw new BadRequestException(
              'Nominal upah atau lembur tidak valid',
            );
          }

          return Math.round(amount * 100);
        };

        for (const attendance of attendances) {
          const workerId = attendance.workerId;

          if (!grouped.has(workerId)) {
            grouped.set(workerId, {
              workerId,
              attendanceIds: [],
              totalWorkDays: 0,
              totalWageCents: 0,
              totalOvertimeCents: 0,
            });
          }

          const detail = grouped.get(workerId)!;

          detail.attendanceIds.push(attendance.id);
          detail.totalWorkDays += 1;

          detail.totalWageCents += toCents(
            attendance.dailyWage,
          );

          detail.totalOvertimeCents += toCents(
            attendance.overtimeAmount,
          );
        }

        // 4. Buat payroll utama.
        const payroll = await tx.payroll.create({
          data: {
            projectId: dto.projectId,
            startDate,
            endDate,
            createdById: user.sub,
          },
        });

        // 5. Buat payroll detail setiap pekerja.
        for (const detail of grouped.values()) {
          const totalAmountCents =
            detail.totalWageCents +
            detail.totalOvertimeCents;

          const payrollDetail =
            await tx.payrollDetail.create({
              data: {
                payrollId: payroll.id,
                workerId: detail.workerId,
                totalWorkDays: detail.totalWorkDays,
                totalWage: (
                  detail.totalWageCents / 100
                ).toFixed(2),
                totalOvertime: (
                  detail.totalOvertimeCents / 100
                ).toFixed(2),
                totalAmount: (
                  totalAmountCents / 100
                ).toFixed(2),
                status: 'UNPAID',
              },
            });

          // 6. Hubungkan attendance dengan payroll detail.
          const linked = await tx.attendance.updateMany({
            where: {
              id: {
                in: detail.attendanceIds,
              },
              payrollDetailId: null,
            },
            data: {
              payrollDetailId: payrollDetail.id,
            },
          });

          if (
            linked.count !== detail.attendanceIds.length
          ) {
            throw new ConflictException(
              'Sebagian presensi sudah masuk payroll lain',
            );
          }
        }

        // 7. Kembalikan hasil payroll.
        return tx.payroll.findUniqueOrThrow({
          where: {
            id: payroll.id,
          },
          include: {
            project: {
              select: {
                id: true,
                name: true,
              },
            },
            details: {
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
                worker: {
                  name: 'asc',
                },
              },
            },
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
          'Payroll untuk proyek dan periode tersebut sudah dibuat',
        );
      }

      throw error;
    }
  }

  // =====================================
  // FILTER HELPER & SUMMARY
  // =====================================

  private buildFilterWhere(user: AuthUser, query?: PayrollQueryDto) {
    const startDate = query?.startDate
      ? parseStrictIsoDate(query.startDate, 'startDate')
      : undefined;
    const endDate = query?.endDate
      ? parseStrictIsoDate(query.endDate, 'endDate')
      : undefined;

    if (startDate && endDate && startDate > endDate) {
      throw new BadRequestException(
        'Tanggal mulai tidak boleh melewati tanggal akhir',
      );
    }

    return {
      ...(user.role === 'DIRECTOR'
        ? {}
        : {
            project: {
              supervisorId: user.sub,
            },
          }),
      ...(query?.projectId ? { projectId: query.projectId } : {}),
      ...(startDate ? { endDate: { gte: startDate } } : {}),
      ...(endDate ? { startDate: { lte: endDate } } : {}),
    };
  }

  // =====================================
  // GET ALL PAYROLL
  // =====================================

  async findAll(user: AuthUser, query?: PayrollQueryDto) {
    const where = this.buildFilterWhere(user, query);

    return this.prisma.payroll.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
        details: {
          include: {
            worker: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        startDate: 'desc',
      },
    });
  }

  async getSummary(user: AuthUser, query?: PayrollQueryDto) {
    const where = this.buildFilterWhere(user, query);

    const payrolls = await this.prisma.payroll.findMany({
      where,
      select: {
        id: true,
        details: {
          select: {
            workerId: true,
            totalWorkDays: true,
            totalWage: true,
            totalOvertime: true,
            totalAmount: true,
          },
        },
      },
    });

    const allDetails = payrolls.flatMap((p) => p.details);
    const aggregated = computeDetailsSummary(allDetails);

    return {
      payrollCount: payrolls.length,
      totalPayroll: aggregated.totalAmount,
      workerCount: aggregated.workerCount,
      totalWorkDays: aggregated.totalWorkDays,
      totalWage: aggregated.totalWage,
      totalOvertime: aggregated.totalOvertime,
    };
  }

  // =====================================
  // GET PAYROLL DETAIL
  // =====================================

  async findOne(id: string, user: AuthUser) {
    const payroll = await this.prisma.payroll.findFirst({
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
          },
        },
        details: {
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
            worker: {
              name: 'asc',
            },
          },
        },
      },
    });

    if (!payroll) {
      throw new NotFoundException(
        'Payroll tidak ditemukan',
      );
    }

    return {
      ...payroll,
      summary: computeDetailsSummary(payroll.details),
    };
  }
}
