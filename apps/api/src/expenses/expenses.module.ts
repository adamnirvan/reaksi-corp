import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { DailyReportsModule } from '../daily-reports/daily-reports.module.js';

import { ExpensesController } from './expenses.controller.js';
import { ExpensesService } from './expenses.service.js';

@Module({
  imports: [AuthModule, DailyReportsModule],
  controllers: [ExpensesController],
  providers: [ExpensesService, RolesGuard],
})
export class ExpensesModule {}
