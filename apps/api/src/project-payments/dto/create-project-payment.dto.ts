import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

import { ProjectPaymentType } from '../../generated/prisma/enums.js';

export class CreateProjectPaymentDto {
  @ApiProperty({
    example: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    description: 'ID proyek',
  })
  @IsUUID()
  projectId: string;

  @ApiProperty({
    enum: ProjectPaymentType,
    example: 'INITIAL',
    description: 'INITIAL = pembayaran awal, RETENTION = pencairan retensi',
  })
  @IsEnum(ProjectPaymentType)
  type: ProjectPaymentType;

  @ApiProperty({
    example: '180000000',
    description: 'Nominal dana yang benar-benar diterima',
  })
  @IsNumberString()
  @IsNotEmpty()
  amount: string;

  @ApiProperty({
    example: '2026-12-07',
    description: 'Tanggal penerimaan dana',
  })
  @IsDateString()
  receivedAt: string;

  @ApiPropertyOptional({
    example: 'Pembayaran awal proyek dari klien',
    description: 'Keterangan tambahan',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
