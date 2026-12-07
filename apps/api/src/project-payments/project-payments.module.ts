import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

import { ProjectPaymentsController } from './project-payments.controller.js';
import { ProjectPaymentsService } from './project-payments.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ProjectPaymentsController],
  providers: [ProjectPaymentsService, RolesGuard],
})
export class ProjectPaymentsModule {}
