import { Module } from '@nestjs/common';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { DatabaseController } from './database/database.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { UsersModule } from './users/users.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { WorkersModule } from './workers/workers.module.js';

@Module({
  imports: [PrismaModule, AuthModule, UsersModule, ProjectsModule, WorkersModule],
  controllers: [AppController, DatabaseController],
  providers: [AppService],
})
export class AppModule {}