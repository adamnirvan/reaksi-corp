import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class DailyReportTrendQueryDto {
  @ApiProperty({ example: 'uuid-project-123' })
  @IsUUID()
  projectId: string;

  @ApiPropertyOptional({ example: '2026-12-10' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-16' })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class DailyReportDetailQueryDto {
  @ApiProperty({ example: 'uuid-project-123' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateString()
  date: string;
}

export class DailyReportInsightDto {
  @ApiProperty({ example: 'uuid-project-123' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2026-12-16' })
  @IsDateString()
  endDate: string;
}
