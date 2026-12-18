import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateProjectDto {
  @ApiPropertyOptional({ example: 'Perawatan Taman Summarecon' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  name?: string;

  @ApiPropertyOptional({
    example: 'Perawatan taman dan pohon',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ example: '2026-12-01', format: 'date' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2027-03-01', format: 'date' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    example: '200000000',
    description: 'Nilai kontrak dalam rupiah',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  contractValue?: string;

  @ApiPropertyOptional({
    example: '150000000',
    description: 'Modal awal perusahaan dalam rupiah',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  initialCapital?: string;

  @ApiPropertyOptional({
    example: '10.00',
    description: 'Persentase retensi proyek (%)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  retentionRate?: string;

  @ApiPropertyOptional({
    example: 3,
    description: 'Masa garansi dalam bulan',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  warrantyDuration?: number;

  @ApiPropertyOptional({ example: 'supervisor@reaksi-corp.com' })
  @IsOptional()
  @IsEmail()
  supervisorEmail?: string;
}
