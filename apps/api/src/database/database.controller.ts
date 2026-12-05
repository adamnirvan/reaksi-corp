import { Controller, Get } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";

@Controller("database")
export class DatabaseController {
  constructor(private readonly prisma: PrismaService) {}

  @Get("check")
  async checkConnection() {
    await this.prisma.$queryRaw`SELECT 1`;

    return {
      status: "success",
      message: "Database connected successfully",
    };
  }
}