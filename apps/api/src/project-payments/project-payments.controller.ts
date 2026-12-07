import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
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

import { ProjectPaymentsService } from './project-payments.service.js';
import { CreateProjectPaymentDto } from './dto/create-project-payment.dto.js';

@ApiTags('Project Payments')
@ApiBearerAuth('access-token')
@Controller('project-payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProjectPaymentsController {
  constructor(
    private readonly projectPaymentsService: ProjectPaymentsService,
  ) {}

  @Post()
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mencatat penerimaan dana proyek',
  })
  @ApiCreatedResponse({
    description: 'Penerimaan dana berhasil dicatat',
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat mencatat penerimaan',
  })
  @ApiConflictResponse({
    description: 'Jenis pembayaran sudah pernah dicatat',
  })
  create(
    @Body() dto: CreateProjectPaymentDto,
    @CurrentUser() user: any,
  ) {
    return this.projectPaymentsService.create(dto, user);
  }

  @Get()
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil daftar penerimaan dana proyek',
  })
  @ApiOkResponse({
    description: 'Daftar penerimaan berhasil diambil',
  })
  findAll(@CurrentUser() user: any) {
    return this.projectPaymentsService.findAll(user);
  }

  @Get(':id')
  @Roles('DIRECTOR', 'SUPERVISOR')
  @ApiOperation({
    summary: 'Mengambil detail penerimaan dana',
  })
  @ApiOkResponse({
    description: 'Detail penerimaan berhasil diambil',
  })
  @ApiNotFoundResponse({
    description: 'Pembayaran tidak ditemukan',
  })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: any,
  ) {
    return this.projectPaymentsService.findOne(id, user);
  }
}
