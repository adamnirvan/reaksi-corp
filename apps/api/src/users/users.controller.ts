import {
  Body,
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiCreatedResponse,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';

import { UsersService } from './users.service.js';
import { CreateSupervisorDto } from './dto/create-supervisor.dto.js';
import { SupervisorResponseDto } from './dto/supervisor-response.dto.js';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('supervisors')
  @Roles('DIRECTOR')
  @ApiOperation({ summary: 'Membuat akun Supervisor baru' })
  @ApiCreatedResponse({
    description: 'Supervisor berhasil dibuat',
    type: SupervisorResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token tidak valid atau tidak tersedia',
  })
  @ApiForbiddenResponse({
    description: 'Hanya Director yang dapat membuat Supervisor',
  })
  @ApiConflictResponse({
    description: 'Email sudah digunakan',
  })
  createSupervisor(@Body() dto: CreateSupervisorDto) {
    return this.usersService.createSupervisor(dto);
  }
}
