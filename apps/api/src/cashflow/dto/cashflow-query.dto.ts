import { Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CashflowQueryDto {
  @ApiProperty({
    example: '2026-12-01',
    description: 'Tanggal awal periode (YYYY-MM-DD)',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'startDate harus menggunakan format YYYY-MM-DD',
  })
  startDate: string;

  @ApiProperty({
    example: '2026-12-07',
    description: 'Tanggal akhir periode (YYYY-MM-DD)',
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'endDate harus menggunakan format YYYY-MM-DD',
  })
  endDate: string;
}
