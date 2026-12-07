import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'director@reaksi-corp.demo' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'your_password', minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;
}
