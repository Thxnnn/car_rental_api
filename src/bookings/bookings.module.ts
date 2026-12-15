import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PricingModule } from '../pricing/pricing.module.js';
import { UsersModule } from '../users/users.module.js';
import { AdminBookingsController } from './admin-bookings.controller.js';
import { AdminBookingsService } from './admin-bookings.service.js';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { MeBookingsController } from './me-bookings.controller.js';

@Module({
  imports: [PricingModule, UsersModule, AuthModule],
  controllers: [
    BookingsController,
    MeBookingsController,
    AdminBookingsController,
  ],
  providers: [BookingsService, AdminBookingsService],
})
export class BookingsModule {}
