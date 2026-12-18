import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { DashboardService } from './dashboard.service.js';
import { DashboardSummaryResponseDto } from './dto/dashboard-summary-response.dto.js';

@ApiTags('Dashboard')
@ApiBearerAuth('access-token')
@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengambil ringkasan agregasi Global Dashboard (khusus Director)',
  })
  @ApiOkResponse({
    description: 'Ringkasan dashboard berhasil diambil',
    type: DashboardSummaryResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengakses Global Dashboard summary',
  })
  getSummary() {
    return this.dashboardService.getSummary();
  }
}
