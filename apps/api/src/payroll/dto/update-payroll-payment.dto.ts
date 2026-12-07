import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdatePayrollPaymentDto {
  @ApiPropertyOptional({
    example: 'Pembayaran upah minggu kedua Desember',
    description: 'Catatan pembayaran',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
