import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CreateSupervisorDto {
  @ApiProperty({ example: 'Supervisor Pertama' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ example: 'supervisor@reaksi-corp.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Supervisor123!', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;
}
