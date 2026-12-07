import {
  Body,
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

import { DailyReportsService } from './daily-reports.service.js';
import { CreateDailyReportDto } from './dto/create-daily-report.dto.js';

@ApiTags('Daily Reports')
@ApiBearerAuth('access-token')
@Controller('daily-reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DailyReportsController {
  constructor(
    private readonly dailyReportsService: DailyReportsService,
  ) {}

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
}