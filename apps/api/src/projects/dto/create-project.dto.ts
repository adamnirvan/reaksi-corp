import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateProjectDto {
  @ApiProperty({ example: 'Perawatan Taman Summarecon' })
  @IsString()
  @MinLength(3)
  name: string;

  @ApiPropertyOptional({ example: 'Perawatan taman dan pohon' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '2026-12-01', format: 'date' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2027-03-01', format: 'date' })
  @IsDateString()
  endDate: string;

  @ApiProperty({
    example: '200000000',
    description: 'Nilai kontrak dalam rupiah',
  })
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  contractValue: string;

  @ApiProperty({
    example: '150000000',
    description: 'Modal awal perusahaan dalam rupiah',
  })
  @IsString()
  @Matches(/^\d+(\.\d{1,2})?$/)
  initialCapital: string;

  @ApiProperty({ example: 'supervisor@reaksi-corp.com' })
  @IsEmail()
  supervisorEmail: string;
}
