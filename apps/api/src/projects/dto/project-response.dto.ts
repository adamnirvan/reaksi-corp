import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProjectSupervisorDto {
  @ApiProperty({ example: 'uuid-user-456' })
  id: string;

  @ApiProperty({ example: 'Budi Santoso' })
  name: string;

  @ApiProperty({ example: 'budi@reaksi-corp.local' })
  email: string;
}

export class ProjectResponseDto {
  @ApiProperty({ example: 'uuid-project-123' })
  id: string;

  @ApiProperty({ example: 'Landscape Taman Perumahan' })
  name: string;

  @ApiPropertyOptional({ example: 'Pengerjaan taman area perumahan' })
  description?: string | null;

  @ApiProperty({ example: '2026-12-01T00:00:00.000Z' })
  startDate: Date;

  @ApiProperty({ example: '2027-02-28T00:00:00.000Z' })
  endDate: Date;

  @ApiProperty({ example: '200000000.00' })
  contractValue: string;

  @ApiProperty({ example: '50000000.00' })
  initialCapital: string;

  @ApiProperty({ example: '10.00' })
  retentionRate: string;

  @ApiProperty({ example: 3 })
  warrantyDuration: number;

  @ApiProperty({ type: ProjectSupervisorDto })
  supervisor: ProjectSupervisorDto;
}