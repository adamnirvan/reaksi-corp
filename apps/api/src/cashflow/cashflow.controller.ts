import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

import { CashflowService } from './cashflow.service.js';
import { CashflowQueryDto } from './dto/cashflow-query.dto.js';

@ApiTags('Cashflow')
@ApiBearerAuth('access-token')
@Controller('cashflow')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CashflowController {
  constructor(
    private readonly cashflowService: CashflowService,
  ) {}

  @Get(':projectId')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil laporan arus kas proyek berdasarkan periode',
  })
  @ApiQuery({
    name: 'startDate',
    required: true,
    example: '2026-12-01',
  })
  @ApiQuery({
    name: 'endDate',
    required: true,
    example: '2026-12-07',
  })
  @ApiOkResponse({
    description: 'Laporan arus kas proyek berhasil diambil',
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid',
  })
  @ApiForbiddenResponse({
    description: 'Tidak memiliki akses ke proyek',
  })
  getProjectCashflow(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Query() query: CashflowQueryDto,
    @CurrentUser() user: any,
  ) {
    return this.cashflowService.getProjectCashflow(
      projectId,
      query,
      user,
    );
  }
}
