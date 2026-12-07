import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

import { WorkersController } from './workers.controller.js';
import { WorkersService } from './workers.service.js';

@Module({
  imports: [AuthModule],
  controllers: [WorkersController],
  providers: [WorkersService, RolesGuard],
})
export class WorkersModule {}