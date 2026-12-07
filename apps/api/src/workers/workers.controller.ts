import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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

import { WorkersService } from './workers.service.js';
import { CreateWorkerDto } from './dto/create-worker.dto.js';
import { UpdateWorkerDto } from './dto/update-worker.dto.js';
import { WorkerResponseDto } from './dto/worker-response.dto.js';

@ApiTags('Workers')
@ApiBearerAuth('access-token')
@Controller('workers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WorkersController {
  constructor(private readonly workersService: WorkersService) {}

  @Post()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({ summary: 'Menambahkan pekerja baru' })
  @ApiCreatedResponse({
    description: 'Pekerja berhasil ditambahkan',
    type: WorkerResponseDto,
  })
  @ApiUnauthorizedResponse({ description: 'Token tidak valid' })
  create(@Body() dto: CreateWorkerDto) {
    return this.workersService.create(dto);
  }

  @Get()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil daftar pekerja sesuai hak akses pengguna',
  })
  @ApiOkResponse({
    description: 'Daftar pekerja berhasil diambil',
    type: WorkerResponseDto,
    isArray: true,
  })
  @ApiUnauthorizedResponse({ description: 'Token tidak valid' })
  findAll(@CurrentUser() user: any) {
    return this.workersService.findAll(user);
  }

  @Patch(':id')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengubah data atau status pekerja (Director)',
  })
  @ApiOkResponse({
    description: 'Data pekerja berhasil diperbarui',
    type: WorkerResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengubah data pekerja',
  })
  @ApiNotFoundResponse({ description: 'Pekerja tidak ditemukan' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkerDto,
  ) {
    return this.workersService.update(id, dto);
  }
}