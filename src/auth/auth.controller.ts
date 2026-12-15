import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../users/user.types.js';
import { AuthService } from './auth.service.js';
import {
  AuthResponseDto,
  AuthUserDto,
  LoginDto,
  RefreshDto,
  RegisterDto,
  TokensDto,
} from './dto/auth.dto.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('register')
  @ApiCreatedResponse({ type: AuthResponseDto })
  @ApiBadRequestResponse({ description: 'body ผิด' })
  @ApiConflictResponse({ description: 'email นี้สมัครแล้ว' })
  register(@Body() dto: RegisterDto): Promise<AuthResponseDto> {
    return this.auth.register(dto);
  }

  // login ไม่ได้สร้างข้อมูล → 200 แทน 201
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'email หรือรหัสผ่านไม่ถูกต้อง' })
  @ApiForbiddenResponse({ description: 'บัญชีถูกระงับ (รหัสผ่านถูกแล้ว)' })
  login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    return this.auth.login(dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: TokensDto })
  @ApiUnauthorizedResponse({ description: 'refresh token ผิดหรือหมดอายุ หรือบัญชีถูกระงับ' })
  refresh(@Body() dto: RefreshDto): Promise<TokensDto> {
    return this.auth.refresh(dto.refreshToken);
  }

  // ไม่มี @Public() → ต้องส่ง Bearer access token · ทุก role เรียกได้
  @Can.Anyone()
  @Get('me')
  @ApiBearerAuth()
  @ApiOkResponse({ type: AuthUserDto })
  @ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
  me(@CurrentUser() user: AuthUser): AuthUserDto {
    return user;
  }
}
