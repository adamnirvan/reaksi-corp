import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ProjectStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DailyReportCompletenessService } from '../daily-reports/daily-report-completeness.service.js';
import {
  ForecastResponseDto,
  type ForecastUnavailableCode,
} from './dto/forecast-response.dto.js';
import { ForecastClient } from './forecast-client.js';

type ForecastUser = { sub: string; role: string };
type ProjectDateRange = { startDate: Date; endDate: Date };

function utcDate(value: Date): Date {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
  );
}

export function findLatestEligibleCutoff(
  range: ProjectDateRange,
  asOf: Date,
): Date | null {
  const start = utcDate(range.startDate);
  const end = utcDate(range.endDate);
  const yesterday = utcDate(asOf);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);

  const latestEndEligible = new Date(end);
  latestEndEligible.setUTCDate(latestEndEligible.getUTCDate() - 4);
  const latest = yesterday < latestEndEligible ? yesterday : latestEndEligible;
  const availableDays =
    Math.floor((latest.getTime() - start.getTime()) / 86_400_000) + 1;
  const checkpointDays = Math.floor(availableDays / 3) * 3;

  if (checkpointDays < 3) return null;

  const cutoff = new Date(start);
  cutoff.setUTCDate(cutoff.getUTCDate() + checkpointDays - 1);
  return cutoff;
}

@Injectable()
export class ForecastService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly forecastClient: ForecastClient,
    private readonly completeness: DailyReportCompletenessService,
  ) {}

  async getProjectForecast(
    projectId: string,
    user: ForecastUser,
  ): Promise<ForecastResponseDto> {
    if (user.role !== 'DIRECTOR') {
      throw new ForbiddenException('Hanya Director yang dapat mengakses forecast.');
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        status: true,
        startDate: true,
        endDate: true,
        initialCapital: true,
      },
    });

    if (!project) {
      throw new NotFoundException('Proyek tidak ditemukan.');
    }

    if (project.status !== ProjectStatus.ACTIVE) {
      const statusReason: Record<string, string> = {
        [ProjectStatus.RETENTION]:
          'Forecast tidak dijalankan selama proyek berada dalam masa retensi.',
        [ProjectStatus.COMPLETED]:
          'Forecast tidak dijalankan untuk proyek yang sudah selesai.',
      };
      return this.unavailable(
        projectId,
        'PROJECT_NOT_ACTIVE',
        statusReason[project.status] ?? 'Forecast hanya tersedia untuk proyek aktif.',
      );
    }

    const cutoff = findLatestEligibleCutoff(project, new Date());
    if (!cutoff) {
      return this.unavailable(
        projectId,
        'NO_ELIGIBLE_CUTOFF',
        'Belum ada checkpoint tiga hari yang memenuhi syarat untuk forecast.',
      );
    }

    const status = await this.completeness.getStatus(projectId, project.startDate.toISOString().slice(0, 10), cutoff.toISOString().slice(0, 10), user);
    const missing = status.days.filter((day) => !day.complete);
    if (missing.length) {
      const detail = missing.map((day) => `${day.date}: ${day.missingSections.join(', ')}`).join('; ');
      return this.unavailable(projectId, 'DATA_COMPLETENESS_UNVERIFIABLE', `Laporan belum lengkap: ${detail}`);
    }

    const [attendances, expenses] = await Promise.all([
      this.prisma.attendance.findMany({ where: { projectId, date: { gte: project.startDate, lte: cutoff } }, select: { date: true, dailyWage: true, overtimeAmount: true } }),
      this.prisma.expense.findMany({ where: { projectId, date: { gte: project.startDate, lte: cutoff } }, select: { date: true, category: true, description: true, amount: true } }),
    ]);
    const days = status.days.map((day) => {
      const date = new Date(`${day.date}T00:00:00.000Z`);
      const labor = attendances.filter((row) => row.date.getTime() === date.getTime()).reduce((sum, row) => sum + Number(row.dailyWage) + Number(row.overtimeAmount), 0);
      const dayExpenses = expenses.filter((row) => row.date.getTime() === date.getTime());
      return {
        date: day.date,
        labor,
        material: dayExpenses.filter((row) => row.category === 'MATERIAL').reduce((sum, row) => sum + Number(row.amount), 0),
        other: dayExpenses.filter((row) => row.category !== 'MATERIAL').reduce((sum, row) => sum + Number(row.amount), 0),
      };
    });
    const modelResult = await this.forecastClient.forecast({
      project: project.id,
      start: project.startDate.toISOString().slice(0, 10),
      end: project.endDate.toISOString().slice(0, 10),
      capital: Number(project.initialCapital),
      cutoff: cutoff.toISOString().slice(0, 10),
      days,
      descriptions: expenses.slice(0, 3).map((item) => item.description),
    });
    return {
      status: 'available', projectId, forecast: modelResult.forecast,
      limit: modelResult.limit, difference: modelResult.forecast - modelResult.limit,
      alert: modelResult.alert, cutoff: modelResult.cutoff, version: modelResult.version,
    };
  }

  private unavailable(
    projectId: string,
    code: ForecastUnavailableCode,
    reason: string,
  ): ForecastResponseDto {
    return { status: 'unavailable', projectId, code, reason };
  }
}
