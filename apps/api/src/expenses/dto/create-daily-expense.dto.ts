import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

import { ExpenseCategory } from '../../generated/prisma/enums.js';

export class ExpenseRecordDto {
  @ApiProperty({
    enum: ExpenseCategory,
    example: 'MATERIAL',
  })
  @IsEnum(ExpenseCategory)
  category: ExpenseCategory;

  @ApiProperty({ example: 'Pembelian tanah taman' })
  @IsString()
  @MinLength(2)
  description: string;

  @ApiProperty({
    example: '500000',
    description: 'Nominal pengeluaran dalam rupiah',
  })
  @IsNumberString()
  amount: string;
}

export class CreateDailyExpenseDto {
  @ApiProperty({ example: 'uuid-project-123' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateString()
  date: string;

  @ApiProperty({ type: [ExpenseRecordDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ExpenseRecordDto)
  records: ExpenseRecordDto[];
}