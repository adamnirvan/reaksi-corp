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

import { ExpensesService } from './expenses.service.js';
import { CreateDailyExpenseDto } from './dto/create-daily-expense.dto.js';
import { UpdateExpenseDto } from './dto/update-expense.dto.js';

@ApiTags('Expenses')
@ApiBearerAuth('access-token')
@Controller('expenses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExpensesController {
  constructor(
    private readonly expensesService: ExpensesService,
  ) {}

  @Post()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mencatat beberapa pengeluaran proyek sekaligus',
  })
  @ApiCreatedResponse({
    description: 'Pengeluaran harian berhasil disimpan',
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid',
  })
  @ApiForbiddenResponse({
    description: 'Tidak memiliki akses ke proyek',
  })
  createDaily(
    @Body() dto: CreateDailyExpenseDto,
    @CurrentUser() user: any,
  ) {
    return this.expensesService.createDaily(dto, user);
  }

  @Get()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil daftar pengeluaran proyek',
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
    description: 'Daftar pengeluaran berhasil diambil',
  })
  findAll(
    @CurrentUser() user: any,
    @Query('projectId') projectId?: string,
    @Query('date') date?: string,
  ) {
    return this.expensesService.findAll(
      user,
      projectId,
      date,
    );
  }

  @Get(':id')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil detail pengeluaran berdasarkan ID',
  })
  @ApiOkResponse({
    description: 'Detail pengeluaran berhasil diambil',
  })
  @ApiNotFoundResponse({
    description: 'Pengeluaran tidak ditemukan',
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ) {
    return this.expensesService.findOne(id, user);
  }

  @Patch(':id')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Memperbarui catatan pengeluaran',
  })
  @ApiOkResponse({
    description: 'Pengeluaran berhasil diperbarui',
  })
  @ApiNotFoundResponse({
    description: 'Pengeluaran tidak ditemukan',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenseDto,
    @CurrentUser() user: any,
  ) {
    return this.expensesService.update(id, dto, user);
  }
}