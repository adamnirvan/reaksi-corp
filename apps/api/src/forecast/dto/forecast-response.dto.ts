import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type ForecastUnavailableCode =
  | 'PROJECT_NOT_ACTIVE'
  | 'NO_ELIGIBLE_CUTOFF'
  | 'DATA_COMPLETENESS_UNVERIFIABLE';

export class ForecastResponseDto {
  @ApiProperty({ description: 'ID proyek' })
  projectId: string;

  @ApiProperty({ enum: ['available', 'unavailable'] })
  status: 'available' | 'unavailable';

  @ApiPropertyOptional({ enum: [
    'PROJECT_NOT_ACTIVE',
    'NO_ELIGIBLE_CUTOFF',
    'DATA_COMPLETENESS_UNVERIFIABLE',
  ] })
  code?: ForecastUnavailableCode;

  @ApiPropertyOptional()
  reason?: string;

  @ApiPropertyOptional({ description: 'Prakiraan pengeluaran 3 hari dalam IDR' })
  forecast?: number;

  @ApiPropertyOptional({ description: 'Alokasi pengeluaran 3 hari dalam IDR' })
  limit?: number;

  @ApiPropertyOptional({ description: 'Selisih forecast dikurangi limit dalam IDR' })
  difference?: number;

  @ApiPropertyOptional()
  alert?: boolean;

  @ApiPropertyOptional()
  cutoff?: string;

  @ApiPropertyOptional()
  version?: string;
}
