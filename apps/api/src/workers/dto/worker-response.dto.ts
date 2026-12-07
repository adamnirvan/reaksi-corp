import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WorkerResponseDto {
  @ApiProperty({ example: 'uuid-worker-123' })
  id: string;

  @ApiProperty({ example: 'Budi Santoso' })
  name: string;

  @ApiPropertyOptional({ example: '081234567890', nullable: true })
  phone: string | null;

  @ApiProperty({ example: true })
  isActive: boolean;

  @ApiPropertyOptional({ example: 'Tukang taman', nullable: true })
  defaultJobTitle: string | null;

  @ApiProperty({ example: '150000.00' })
  defaultDailyWage: string;

  @ApiProperty({ example: '2026-12-05T08:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2026-12-05T08:00:00.000Z' })
  updatedAt: Date;
}