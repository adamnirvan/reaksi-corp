import { ApiProperty } from '@nestjs/swagger';

export class LoginUserDto {
  @ApiProperty({ example: 'uuid-user-123' })
  id: string;

  @ApiProperty({ example: 'Administrator' })
  name: string;

  @ApiProperty({ example: 'director@reaksi-corp.local' })
  email: string;

  @ApiProperty({ example: 'DIRECTOR', enum: ['DIRECTOR', 'SUPERVISOR'] })
  role: string;
}

export class LoginResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ type: LoginUserDto })
  user: LoginUserDto;
}