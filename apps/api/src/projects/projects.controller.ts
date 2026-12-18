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
import { UpdateProjectDto } from './dto/update-project.dto.js';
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

  @Patch(':id')
  @Roles('DIRECTOR')
  @ApiOperation({ summary: 'Memperbarui data proyek (Director)' })
  @ApiParam({
    name: 'id',
    description: 'UUID proyek',
    example: 'uuid-project-123',
  })
  @ApiOkResponse({
    description: 'Proyek berhasil diperbarui',
    type: ProjectResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mengubah proyek',
  })
  @ApiNotFoundResponse({
    description: 'Proyek atau supervisor tidak ditemukan',
  })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(id, dto);
  }
}
