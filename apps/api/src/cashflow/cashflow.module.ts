import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

import { CashflowController } from './cashflow.controller.js';
import { CashflowService } from './cashflow.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CashflowController],
  providers: [CashflowService, RolesGuard],
})
export class CashflowModule {}
