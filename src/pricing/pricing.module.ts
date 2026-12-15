import { Module } from '@nestjs/common';
import { PricingService } from './pricing.service.js';

// BookingsModule ใช้คิดราคาทั้งตอน quote และตอนจองจริง
@Module({
  providers: [PricingService],
  exports: [PricingService],
})
export class PricingModule {}
