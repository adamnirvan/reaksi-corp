
import { ApiProperty } from '@nestjs/swagger';
import {
  IsDateString,
  IsUUID,
} from 'class-validator';

export class CreatePayrollDto {
  @ApiProperty({
    example: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx',
    description: 'ID proyek yang akan dibuatkan payroll',
  })
  @IsUUID()
  projectId: string;

  @ApiProperty({
    example: '2026-12-01',
    description: 'Tanggal awal periode payroll',
  })
  @IsDateString()
  startDate: string;

  @ApiProperty({
    example: '2026-12-07',
    description: 'Tanggal akhir periode payroll',
  })
  @IsDateString()
  endDate: string;
}
