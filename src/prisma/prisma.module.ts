import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// @Global: inject PrismaService anywhere without importing PrismaModule again.
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
