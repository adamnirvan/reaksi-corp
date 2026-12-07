import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

import { AttendanceRecordDto } from '../../attendance/dto/create-daily-attendance.dto.js';
import { ExpenseRecordDto } from '../../expenses/dto/create-daily-expense.dto.js';

export class CreateDailyReportDto {
  @ApiProperty({ example: 'uuid-project-123' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateString()
  date: string;

  @ApiPropertyOptional({
    type: [AttendanceRecordDto],
    description: 'Daftar catatan kehadiran pekerja',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordDto)
  attendances?: AttendanceRecordDto[];

  @ApiPropertyOptional({
    type: [ExpenseRecordDto],
    description: 'Daftar pengeluaran proyek',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExpenseRecordDto)
  expenses?: ExpenseRecordDto[];
}