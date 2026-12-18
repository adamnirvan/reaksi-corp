import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumberString, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateWorkerDto {
  @ApiProperty({ example: 'Budi Santoso' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({ example: '081234567890' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'Tukang taman' })
  @IsOptional()
  @IsString()
  defaultJobTitle?: string;

  @ApiPropertyOptional({ example: '150000.00', description: 'Upah default harian dalam rupiah' })
  @IsOptional()
  @IsNumberString()
  defaultDailyWage?: string;
}
