import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil daftar payroll sesuai hak akses',
  })
  @ApiOkResponse({
    description: 'Daftar payroll berhasil diambil',
  })
  findAll(@CurrentUser() user: any) {
    return this.payrollService.findAll(user);
  }

  @Get(':id')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil detail payroll berdasarkan ID',
  })
  @ApiOkResponse({
    description: 'Detail payroll berhasil diambil',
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

  @Patch(':id/details/:detailId/pay')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Menandai pembayaran pekerja sebagai lunas',
  })
  @ApiOkResponse({
    description: 'Status pembayaran berhasil diperbarui',
  })
  @ApiConflictResponse({
    description: 'Pembayaran sudah lunas',
  })
  @ApiNotFoundResponse({
    description: 'Payroll atau detail payroll tidak ditemukan',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengonfirmasi pembayaran',
  })
  markAsPaid(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('detailId', ParseUUIDPipe) detailId: string,
    @CurrentUser() user: any,
  ) {
    return this.payrollService.markAsPaid(
      id,
      detailId,
      user,
    );
  }
}
