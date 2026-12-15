import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { AdminPolicy } from './admin.policy.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuth } from './jwt-auth.provider.js';
import { RefreshTokenService } from './refresh-token.service.js';

// AuthenticationModule (guard ทั้งแอป) ตั้งค่าไว้ใน AppModule
@Module({
  imports: [UsersModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuth, RefreshTokenService, AdminPolicy],
  exports: [AuthService],
})
export class AuthModule {}
