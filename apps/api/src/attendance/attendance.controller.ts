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
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

import { AttendanceService } from './attendance.service.js';
import { CreateDailyAttendanceDto } from './dto/create-daily-attendance.dto.js';
import { UpdateAttendanceDto } from './dto/update-attendance.dto.js';

@ApiTags('Attendance')
@ApiBearerAuth('access-token')
@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(
    private readonly attendanceService: AttendanceService,
  ) {}

  @Post()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mencatat kehadiran banyak pekerja dalam satu submit',
  })
  @ApiCreatedResponse({
    description: 'Presensi harian berhasil disimpan',
  })
  @ApiForbiddenResponse({
    description: 'Tidak memiliki akses ke proyek',
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid',
  })
  createDaily(
    @Body() dto: CreateDailyAttendanceDto,
    @CurrentUser() user: any,
  ) {
    return this.attendanceService.createDaily(dto, user);
  }

  @Get()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil daftar presensi',
  })
  @ApiQuery({
    name: 'projectId',
    required: false,
    description: 'Filter berdasarkan UUID proyek',
  })
  @ApiQuery({
    name: 'date',
    required: false,
    example: '2026-12-10',
    description: 'Filter berdasarkan tanggal',
  })
  @ApiOkResponse({
    description: 'Daftar presensi berhasil diambil',
  })
  findAll(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('date') date?: string,
  ) {
    return this.attendanceService.findAll(
      user,
      projectId,
      date,
    );
  }

  @Get(':id')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil detail presensi berdasarkan ID',
  })
  @ApiOkResponse({
    description: 'Detail presensi berhasil diambil',
  })
  @ApiNotFoundResponse({
    description: 'Presensi tidak ditemukan',
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ) {
    return this.attendanceService.findOne(id, user);
  }

  @Patch(':id')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Memperbarui catatan presensi',
  })
  @ApiOkResponse({
    description: 'Presensi berhasil diperbarui',
  })
  @ApiNotFoundResponse({
    description: 'Presensi tidak ditemukan',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttendanceDto,
    @CurrentUser() user: any,
  ) {
    return this.attendanceService.update(id, dto, user);
  }
}