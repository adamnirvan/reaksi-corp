import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

import { DailyReportsService } from './daily-reports.service.js';
import { DailyReportCompletenessService } from './daily-report-completeness.service.js';
import { CreateDailyReportDto } from './dto/create-daily-report.dto.js';
import {
  DailyReportDetailQueryDto,
  DailyReportInsightDto,
  DailyReportTrendQueryDto,
} from './dto/daily-report-query.dto.js';

@ApiTags('Daily Reports')
@ApiBearerAuth('access-token')
@Controller('daily-reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DailyReportsController {
  constructor(
    private readonly dailyReportsService: DailyReportsService,
    private readonly completenessService: DailyReportCompletenessService,
  ) {}

  @Patch(':projectId/:date/attendance/confirm')
  @Roles('SUPERVISOR')
  @ApiOperation({
    summary: 'Konfirmasi presensi harian proyek oleh Supervisor',
  })
  @ApiOkResponse({
    description: 'Presensi harian berhasil dikonfirmasi',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Supervisor yang dapat mengonfirmasi laporan',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau bukan tanggung jawab Supervisor ini',
  })
  confirmAttendance(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('date') date: string, @CurrentUser() user: any) {
    return this.completenessService.confirm(projectId, date, 'attendance', user);
  }

  @Patch(':projectId/:date/expenses/confirm')
  @Roles('SUPERVISOR')
  @ApiOperation({
    summary: 'Konfirmasi pengeluaran harian proyek oleh Supervisor',
  })
  @ApiOkResponse({
    description: 'Pengeluaran harian berhasil dikonfirmasi',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Supervisor yang dapat mengonfirmasi laporan',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau bukan tanggung jawab Supervisor ini',
  })
  confirmExpenses(@Param('projectId', ParseUUIDPipe) projectId: string, @Param('date') date: string, @CurrentUser() user: any) {
    return this.completenessService.confirm(projectId, date, 'expenses', user);
  }

  @Get('completeness')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil status konfirmasi laporan harian proyek dalam rentang tanggal',
  })
  @ApiOkResponse({
    description: 'Status kelengkapan laporan harian berhasil diambil',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau tidak memiliki akses',
  })
  getCompleteness(@Query('projectId', ParseUUIDPipe) projectId: string, @Query('from') from: string, @Query('to') to: string, @CurrentUser() user: any) {
    return this.completenessService.getStatus(projectId, from, to, user);
  }

  @Post()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Membuat laporan harian proyek',
    description:
      'Menyimpan presensi pekerja dan pengeluaran proyek dalam satu transaksi.',
  })
  @ApiCreatedResponse({
    description: 'Laporan harian berhasil disimpan',
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid',
  })
  @ApiForbiddenResponse({
    description: 'Tidak memiliki akses ke proyek',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan',
  })
  create(
    @Body() dto: CreateDailyReportDto,
    @CurrentUser() user: any,
  ) {
    return this.dailyReportsService.create(dto, user);
  }

  @Get('trend')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil ringkasan tren harian proyek untuk grafik 7 hari',
  })
  @ApiOkResponse({
    description: 'Data tren harian dan ringkasan modal berhasil diambil',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau tidak memiliki akses',
  })
  getTrend(
    @Query() query: DailyReportTrendQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.dailyReportsService.getTrend(query, user);
  }

  @Get('detail')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil detail laporan harian (presensi & pengeluaran) per tanggal',
  })
  @ApiOkResponse({
    description: 'Detail laporan harian berhasil diambil',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau tidak memiliki akses',
  })
  getDetail(
    @Query() query: DailyReportDetailQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.dailyReportsService.getDetail(query, user);
  }

  @Post('insights')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Menghasilkan ringkasan AI (7 Day Reports) berdasarkan data proyek',
  })
  @ApiCreatedResponse({
    description: 'Ringkasan AI berhasil dibuat',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau tidak memiliki akses',
  })
  generateInsights(
    @Body() dto: DailyReportInsightDto,
    @CurrentUser() user: any,
  ) {
    return this.dailyReportsService.generateInsights(dto, user);
  }
}
