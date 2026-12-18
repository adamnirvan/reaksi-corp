import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';

import { DailyReportsController } from './daily-reports.controller.js';
import { DailyReportsService } from './daily-reports.service.js';
import { DailyReportCompletenessService } from './daily-report-completeness.service.js';

@Module({
  imports: [AuthModule],
  controllers: [DailyReportsController],
  providers: [DailyReportsService, DailyReportCompletenessService, RolesGuard],
  exports: [DailyReportCompletenessService],
})
export class DailyReportsModule {}
