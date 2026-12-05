import {
    Body,
    Controller,
    Get,
    Post,
    UseGuards,
} from '@nestjs/common';

import {
    ApiBearerAuth,
    ApiOperation,
    ApiTags,
    ApiOkResponse,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { LoginResponseDto } from './dto/login-response.dto.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { CurrentUser } from './decorators/current-user.decorator.js';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
    constructor(private readonly authService: AuthService) {}

    @Post('login')
    @ApiOperation({ summary: 'Login Director atau Supervisor' })
    @ApiOkResponse({
        description: 'Login berhasil',
        type: LoginResponseDto,
    })
    @ApiUnauthorizedResponse({
        description: 'Email atau password salah',
    })
    login(@Body() dto: LoginDto) {
        return this.authService.login(dto);
    }

    @UseGuards(JwtAuthGuard)
    @Get('me')
    @ApiBearerAuth('access-token')
    @ApiOperation({
        summary: 'Mendapatkan identitas pengguna yang sedang login',
    })
    @ApiOkResponse({
        description: 'Profil berhasil diambil',
    })
    @ApiUnauthorizedResponse({
        description: 'Token tidak valid atau tidak tersedia',
    })
    getProfile(@CurrentUser() user: any) {
        return user;
    }
}
