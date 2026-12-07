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

enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  SICK = 'SICK',
  LEAVE = 'LEAVE',
}

export class AttendanceRecordDto {
  @ApiProperty({ example: 'uuid-worker-123' })
  @IsUUID()
  workerId: string;

  @ApiProperty({ enum: AttendanceStatus, example: 'PRESENT' })
  @IsEnum(AttendanceStatus)
  status: AttendanceStatus;

  @ApiPropertyOptional({ example: 'Tukang taman' })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiProperty({
    example: '150000',
    description: 'Upah harian dalam rupiah',
  })
  @IsNumberString()
  dailyWage: string;

  @ApiProperty({ example: '2', description: 'Total lembur dalam jam' })
  @IsNumberString()
  overtimeHours: string;

  @ApiProperty({
    example: '50000',
    description: 'Nominal upah lembur dalam rupiah',
  })
  @IsNumberString()
  overtimeAmount: string;
}

export class CreateDailyAttendanceDto {
  @ApiProperty({ example: 'uuid-project-123' })
  @IsUUID()
  projectId: string;

  @ApiProperty({ example: '2026-12-10' })
  @IsDateString()
  date: string;

  @ApiProperty({ type: [AttendanceRecordDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordDto)
  records: AttendanceRecordDto[];
}