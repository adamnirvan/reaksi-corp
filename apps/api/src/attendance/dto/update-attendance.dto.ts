import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';

enum AttendanceStatus {
  PRESENT = 'PRESENT',
  ABSENT = 'ABSENT',
  SICK = 'SICK',
  LEAVE = 'LEAVE',
}

export class UpdateAttendanceDto {
  @ApiPropertyOptional({ enum: AttendanceStatus })
  @IsOptional()
  @IsEnum(AttendanceStatus)
  status?: AttendanceStatus;

  @ApiPropertyOptional({ example: 'Tukang taman' })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiPropertyOptional({ example: '150000' })
  @IsOptional()
  @IsNumberString()
  dailyWage?: string;

  @ApiPropertyOptional({ example: '2' })
  @IsOptional()
  @IsNumberString()
  overtimeHours?: string;

  @ApiPropertyOptional({ example: '50000' })
  @IsOptional()
  @IsNumberString()
  overtimeAmount?: string;
}