import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { CarsModule } from './cars/cars.module.js';
import { CountriesModule } from './countries/countries.module.js';
import { MembersModule } from './members/members.module.js';
import { ReportsModule } from './reports/reports.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // guard ทั้งแอป: ทุก route ต้อง login ยกเว้นที่ใส่ @Public()
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        accessToken: {
          key: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
          ttl: '15m',
        },
        // refresh token ทำเองแบบไม่เก็บใน DB (ดู auth/refresh-token.service.ts)
        refreshToken: false,
      }),
    }),
    // ต้องอยู่หลัง AuthenticationModule (ต้องรู้ก่อนว่าใครเรียก)
    // route ที่ไม่ได้ใส่ @Can() / @Can.Anyone() / @Public() จะถูกปฏิเสธทั้งหมด
    AuthorizationModule.forRoot(),
    PrismaModule,
    AuthModule,
    CarsModule,
    CountriesModule,
    BookingsModule,
    MembersModule,
    ReportsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
