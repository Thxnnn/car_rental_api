import { Module } from '@nestjs/common';
import { AdminCarsController } from './admin-cars.controller.js';
import { AdminCarsService } from './admin-cars.service.js';
import { CarImageStorage } from './car-image-storage.js';
import { CarsController } from './cars.controller.js';
import { CarsService } from './cars.service.js';

@Module({
  controllers: [CarsController, AdminCarsController],
  providers: [CarsService, AdminCarsService, CarImageStorage],
})
export class CarsModule {}
