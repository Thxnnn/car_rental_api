import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminMembersController } from './admin-members.controller.js';
import { MembersService } from './members.service.js';

@Module({
  // AuthService: hash รหัสผ่านแบบเดียวกับตอนสมัคร · UsersService: สร้าง user + จับ email ซ้ำ
  imports: [AuthModule, UsersModule],
  controllers: [AdminMembersController],
  providers: [MembersService],
})
export class MembersModule {}
