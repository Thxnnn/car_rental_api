import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { CarStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  detailInclude,
  listInclude,
  searchWhere,
  toDetail,
  toListItem,
} from './car.mapper.js';
import type {
  CarDetailDto,
  CarListItemDto,
  PaginatedDto,
} from './dto/car-response.dto.js';
import type { ListCarsQueryDto } from './dto/list-cars-query.dto.js';

@Injectable()
export class CarsService {
  constructor(private readonly prisma: PrismaService) {}

  /** รายการรถที่เปิดให้เช่า (status = available) + filter / sort / pagination */
  async findAll(query: ListCarsQueryDto): Promise<PaginatedDto<CarListItemDto>> {
    const { page, limit } = query;
    const where = buildWhere(query);
    const sort = query.sort ?? 'name';
    const order = query.order ?? 'asc';
    const sortBy: Prisma.CarOrderByWithRelationInput[] =
      sort === 'name' ? [{ brand: order }, { model: order }] : [{ [sort]: order }];

    const [total, cars] = await this.prisma.$transaction([
      this.prisma.car.count({ where }),
      this.prisma.car.findMany({
        where,
        include: listInclude,
        // id ต่อท้ายให้ลำดับคงที่ เวลาค่าที่ sort ซ้ำกัน (pagination ไม่กระโดด)
        orderBy: [...sortBy, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return { data: cars.map(toListItem), meta: { page, limit, total } };
  }

  /** รายละเอียดรถ · รถที่ inactive หรือไม่มีอยู่ → 404 */
  async findOne(id: string): Promise<CarDetailDto> {
    const car = await this.prisma.car.findFirst({
      where: { id, status: CarStatus.available },
      include: detailInclude,
    });
    if (!car) throw new NotFoundException('Car not found');
    return toDetail(car);
  }
}

function buildWhere(query: ListCarsQueryDto): Prisma.CarWhereInput {
  const where: Prisma.CarWhereInput = { status: CarStatus.available };

  if (query.country) {
    where.countries = { some: { country: { code: query.country } } };
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.dailyRate = { gte: query.minPrice, lte: query.maxPrice };
  }
  if (query.seats !== undefined) where.seats = { gte: query.seats };
  if (query.transmission) where.transmission = query.transmission;
  if (query.search) where.AND = searchWhere(query.search);

  return where;
}
