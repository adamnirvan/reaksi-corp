import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export type ProjectRiskLevel = 'WARNING' | 'OVER_BUDGET';

export class ProjectAtRiskDto {
  @ApiProperty({ example: 'uuid-project-123' })
  projectId: string;

  @ApiProperty({ example: 'Perawatan Taman Summarecon' })
  projectName: string;

  @ApiProperty({ example: 200000000 })
  contractValue: number;

  @ApiProperty({ example: 150000000 })
  initialCapital: number;

  @ApiProperty({ example: 135000000 })
  actualExpenses: number;

  @ApiPropertyOptional({
    example: 90,
    nullable: true,
    description:
      'Persentase pemakaian modal (actualExpenses / initialCapital * 100). Null jika initialCapital bernilai 0.',
  })
  budgetUtilization: number | null;

  @ApiProperty({ example: false })
  overBudget: boolean;

  @ApiProperty({ enum: ['WARNING', 'OVER_BUDGET'], example: 'WARNING' })
  riskLevel: ProjectRiskLevel;
}

export class DashboardSummaryResponseDto {
  @ApiProperty({ example: 4 })
  totalProjects: number;

  @ApiProperty({ example: 800000000 })
  totalContractValue: number;

  @ApiProperty({ example: 500000000 })
  totalInitialCapital: number;

  @ApiProperty({ example: 320000000 })
  totalActualExpenses: number;

  @ApiProperty({ example: 1 })
  overBudgetCount: number;

  @ApiProperty({
    example: 80,
    description: 'Ambang batas persentase pemakaian modal untuk projectsAtRisk',
  })
  riskThresholdPercent: number;

  @ApiProperty({ type: [ProjectAtRiskDto] })
  projectsAtRisk: ProjectAtRiskDto[];
}
