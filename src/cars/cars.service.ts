import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { CarStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CarDetailDto,
  CarListItemDto,
  PaginatedDto,
} from './dto/car-response.dto.js';
import type { ListCarsQueryDto } from './dto/list-cars-query.dto.js';

// ข้อมูลที่ต้องดึงมาพร้อมรถ เพื่อทำ coverImage + countries
const listInclude = {
  // รูปปกก่อน ถ้าไม่มีรูปปกใช้รูปแรกตาม sortOrder
  images: {
    orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
    take: 1,
  },
  countries: { include: { country: true } },
} satisfies Prisma.CarInclude;

const detailInclude = {
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
  countries: { include: { country: true } },
  options: { orderBy: { id: 'asc' } },
} satisfies Prisma.CarInclude;

type CarWithList = Prisma.CarGetPayload<{ include: typeof listInclude }>;
type CarWithDetail = Prisma.CarGetPayload<{ include: typeof detailInclude }>;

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
  if (query.search) {
    where.AND = query.search.split(' ').map((word) => {
      const OR: Prisma.CarWhereInput[] = [
        { brand: { contains: word, mode: 'insensitive' } },
        { model: { contains: word, mode: 'insensitive' } },
      ];
      if (/^\d{4}$/.test(word)) OR.push({ year: Number(word) });
      return { OR };
    });
  }

  return where;
}

function baseFields(car: CarWithList | CarWithDetail) {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    year: car.year,
    seats: car.seats,
    transmission: car.transmission,
    fuelType: car.fuelType,
    hourlyRate: car.hourlyRate,
    dailyRate: car.dailyRate,
    currency: car.currency,
    timezone: car.timezone,
    countries: car.countries.map((c) => c.country.code).sort(),
  };
}

function toListItem(car: CarWithList): CarListItemDto {
  return { ...baseFields(car), coverImage: car.images[0]?.path ?? null };
}

function toDetail(car: CarWithDetail): CarDetailDto {
  const cover =
    car.images.find((img) => img.isCover) ?? car.images[0] ?? null;
  return {
    ...baseFields(car),
    coverImage: cover?.path ?? null,
    descriptionTh: car.descriptionTh,
    descriptionEn: car.descriptionEn,
    options: car.options.map((o) => ({
      id: o.id,
      labelTh: o.labelTh,
      labelEn: o.labelEn,
    })),
    images: car.images.map((img) => ({
      id: img.id,
      path: img.path,
      isCover: img.isCover,
      sortOrder: img.sortOrder,
    })),
  };
}
