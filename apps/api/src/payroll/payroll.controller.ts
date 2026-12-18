import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
  Body,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiConflictResponse,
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

import { PayrollService } from './payroll.service.js';
import { CreatePayrollDto } from './dto/create-payroll.dto.js';
import { PayrollQueryDto } from './dto/payroll-query.dto.js';

@ApiTags('Payroll')
@ApiBearerAuth('access-token')
@Controller('payroll')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PayrollController {
  constructor(
    private readonly payrollService: PayrollService,
  ) {}

  @Post()
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Membuat payroll berdasarkan proyek dan periode',
  })
  @ApiCreatedResponse({
    description: 'Payroll berhasil dibuat',
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat membuat payroll',
  })
  @ApiConflictResponse({
    description: 'Payroll atau presensi sudah digunakan',
  })
  create(
    @Body() dto: CreatePayrollDto,
    @CurrentUser() user: any,
  ) {
    return this.payrollService.create(dto, user);
  }

  @Get()
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengambil daftar payroll (khusus Director)',
  })
  @ApiOkResponse({
    description: 'Daftar payroll berhasil diambil',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengakses data payroll',
  })
  findAll(
    @CurrentUser() user: any,
    @Query() query: PayrollQueryDto,
  ) {
    return this.payrollService.findAll(user, query);
  }

  @Get('summary')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengambil ringkasan total payroll dari backend (khusus Director)',
  })
  @ApiOkResponse({
    description: 'Ringkasan payroll berhasil diambil',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengakses ringkasan payroll',
  })
  getSummary(
    @CurrentUser() user: any,
    @Query() query: PayrollQueryDto,
  ) {
    return this.payrollService.getSummary(user, query);
  }

  @Get(':id')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengambil detail payroll berdasarkan ID (khusus Director)',
  })
  @ApiOkResponse({
    description: 'Detail payroll berhasil diambil',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengakses detail payroll',
  })
  @ApiNotFoundResponse({
    description: 'Payroll tidak ditemukan',
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ) {
    return this.payrollService.findOne(id, user);
  }
}
