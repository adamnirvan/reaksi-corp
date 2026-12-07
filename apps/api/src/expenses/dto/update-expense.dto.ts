import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import { ExpenseCategory } from '../../generated/prisma/enums.js';

export class UpdateExpenseDto {
  @ApiPropertyOptional({
    enum: ExpenseCategory,
    example: 'MATERIAL',
  })
  @IsOptional()
  @IsEnum(ExpenseCategory)
  category?: ExpenseCategory;

  @ApiPropertyOptional({
    example: 'Pembelian pupuk',
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  description?: string;

  @ApiPropertyOptional({
    example: '250000',
  })
  @IsOptional()
  @IsNumberString()
  amount?: string;
}