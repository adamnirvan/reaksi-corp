import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

import { ProjectsService } from './projects.service.js';
import { CreateProjectDto } from './dto/create-project.dto.js';
import { ProjectResponseDto } from './dto/project-response.dto.js';

@ApiTags('Projects')
@ApiBearerAuth('access-token')
@Controller('projects')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @Roles('DIRECTOR')
  @ApiOperation({ summary: 'Membuat proyek baru' })
  @ApiCreatedResponse({
    description: 'Proyek berhasil dibuat',
    type: ProjectResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat membuat proyek',
  })
  @ApiNotFoundResponse({
    description: 'Supervisor tidak ditemukan',
  })
  create(@Body() dto: CreateProjectDto) {
    return this.projectsService.create(dto);
  }

  @Get()
  @ApiOperation({
    summary: 'Mengambil daftar proyek sesuai hak akses pengguna',
  })
  @ApiOkResponse({
    description: 'Daftar proyek berhasil diambil',
    type: ProjectResponseDto,
    isArray: true,
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  findAll(@CurrentUser() user: any) {
    return this.projectsService.findAll(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Mengambil detail proyek berdasarkan ID' })
  @ApiParam({
    name: 'id',
    description: 'UUID proyek',
    example: 'uuid-project-123',
  })
  @ApiOkResponse({
    description: 'Detail proyek berhasil diambil',
    type: ProjectResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  @ApiNotFoundResponse({
    description: 'Proyek tidak ditemukan atau tidak memiliki akses',
  })
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ) {
    return this.projectsService.findOne(id, user);
  }

  @Delete(':id')
  @Roles('DIRECTOR')
  @ApiOperation({ summary: 'Menghapus proyek berdasarkan ID' })
  @ApiParam({
    name: 'id',
    description: 'UUID proyek',
    example: 'uuid-project-123',
  })
  @ApiOkResponse({ description: 'Proyek berhasil dihapus' })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat menghapus proyek',
  })
  @ApiNotFoundResponse({ description: 'Proyek tidak ditemukan' })
  @ApiConflictResponse({
    description:
      'Proyek tidak dapat dihapus karena sudah memiliki data operasional',
  })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.remove(id);
  }

  @Patch(':id/start-retention')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengonfirmasi pekerjaan utama selesai dan memulai masa retensi (khusus Director)',
  })
  @ApiParam({ name: 'id', description: 'UUID proyek' })
  @ApiOkResponse({
    description: 'Proyek berhasil memasuki masa retensi',
    type: ProjectResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengubah status proyek',
  })
  @ApiNotFoundResponse({ description: 'Proyek tidak ditemukan' })
  startRetention(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.startRetention(id);
  }

  @Patch(':id/complete')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Menyelesaikan masa retensi dan menandai proyek COMPLETED (khusus Director)',
  })
  @ApiParam({ name: 'id', description: 'UUID proyek' })
  @ApiOkResponse({
    description: 'Proyek berhasil diselesaikan',
    type: ProjectResponseDto,
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat menyelesaikan proyek',
  })
  @ApiNotFoundResponse({ description: 'Proyek tidak ditemukan' })
  complete(@Param('id', ParseUUIDPipe) id: string) {
    return this.projectsService.complete(id);
  }
}
