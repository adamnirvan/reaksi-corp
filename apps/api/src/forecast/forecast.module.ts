import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { DailyReportsModule } from '../daily-reports/daily-reports.module.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ForecastClient } from './forecast-client.js';
import { ForecastController } from './forecast.controller.js';
import { ForecastService } from './forecast.service.js';

@Module({
  imports: [AuthModule, DailyReportsModule],
  controllers: [ForecastController],
  providers: [ForecastService, ForecastClient, RolesGuard],
})
export class ForecastModule {}
