import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsNumberString,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class UpdateWorkerDto {
  @ApiPropertyOptional({ example: 'Budi Santoso' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiPropertyOptional({ example: '081234567890' })
  @IsOptional()
  @IsString()
  phone?: string | null;

  @ApiPropertyOptional({ example: 'Tukang taman' })
  @IsOptional()
  @IsString()
  defaultJobTitle?: string | null;

  @ApiPropertyOptional({
    example: '150000.00',
    description: 'Upah default harian dalam rupiah',
  })
  @IsOptional()
  @IsNumberString()
  defaultDailyWage?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}