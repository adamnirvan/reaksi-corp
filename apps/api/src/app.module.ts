import { Module } from '@nestjs/common';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { DatabaseController } from './database/database.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { WorkersModule } from './workers/workers.module.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { ExpensesModule } from './expenses/expenses.module.js';
import { DailyReportsModule } from './daily-reports/daily-reports.module.js';
import { PayrollModule } from './payroll/payroll.module.js';
import { ProjectPaymentsModule } from './project-payments/project-payments.module.js';
import { CashflowModule } from './cashflow/cashflow.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { ForecastModule } from './forecast/forecast.module.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UsersModule,
    ProjectsModule,
    WorkersModule,
    AttendanceModule,
    ExpensesModule,
    DailyReportsModule,
    PayrollModule,
    ProjectPaymentsModule,
    CashflowModule,
    DashboardModule,
    ForecastModule,
  ],
  controllers: [AppController, DatabaseController],
  providers: [AppService],
})
export class AppModule {}
