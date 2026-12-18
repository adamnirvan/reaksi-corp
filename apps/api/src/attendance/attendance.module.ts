import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { DailyReportsModule } from '../daily-reports/daily-reports.module.js';

import { AttendanceController } from './attendance.controller.js';
import { AttendanceService } from './attendance.service.js';

@Module({
  imports: [AuthModule, DailyReportsModule],
  controllers: [AttendanceController],
  providers: [AttendanceService, RolesGuard],
})
export class AttendanceModule {}
