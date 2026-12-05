import { ApiProperty } from '@nestjs/swagger';

export class SupervisorResponseDto {
  @ApiProperty({ example: 'uuid-user-456' })
  id: string;

  @ApiProperty({ example: 'Budi Santoso' })
  name: string;

  @ApiProperty({ example: 'budi@reaksi-corp.local' })
  email: string;

  @ApiProperty({ example: 'SUPERVISOR', enum: ['SUPERVISOR'] })
  role: string;
}