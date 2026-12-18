import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { ForecastResponseDto } from './dto/forecast-response.dto.js';
import { ForecastService } from './forecast.service.js';

@ApiTags('Forecast')
@ApiBearerAuth('access-token')
@Controller('forecast')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ForecastController {
  constructor(private readonly forecastService: ForecastService) {}

  @Get(':projectId')
  @Roles('DIRECTOR')
  @ApiOperation({
    summary: 'Mengambil prakiraan pengeluaran proyek tiga hari (khusus Director)',
  })
  @ApiOkResponse({ type: ForecastResponseDto })
  @ApiUnauthorizedResponse({ description: 'Token tidak valid atau tidak tersedia.' })
  @ApiForbiddenResponse({ description: 'Hanya Director yang dapat mengakses forecast.' })
  @ApiNotFoundResponse({ description: 'Proyek tidak ditemukan.' })
  getProjectForecast(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @CurrentUser() user: { sub: string; role: string },
  ) {
    return this.forecastService.getProjectForecast(projectId, user);
  }
}
