import { Prisma } from '../generated/prisma/client.js';
import type { CarDetailDto, CarListItemDto } from './dto/car-response.dto.js';

// ใช้ร่วมกันระหว่างหน้า public (CarsService) กับหลังบ้าน (AdminCarsService)

// ข้อมูลที่ต้องดึงมาพร้อมรถ เพื่อทำ coverImage + countries
export const listInclude = {
  // รูปปกก่อน ถ้าไม่มีรูปปกใช้รูปแรกตาม sortOrder
  images: {
    orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }],
    take: 1,
  },
  countries: { include: { country: true } },
} satisfies Prisma.CarInclude;

export const detailInclude = {
  images: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
  countries: { include: { country: true } },
  options: { orderBy: { id: 'asc' } },
} satisfies Prisma.CarInclude;

export type CarWithList = Prisma.CarGetPayload<{ include: typeof listInclude }>;
export type CarWithDetail = Prisma.CarGetPayload<{
  include: typeof detailInclude;
}>;

/** ค้นหาจากยี่ห้อ / รุ่น / ปี · หลายคำ = ทุกคำต้องเจอ · ปีต้องพิมพ์ครบ 4 หลัก */
export function searchWhere(search: string): Prisma.CarWhereInput[] {
  return search.split(' ').map((word) => {
    const OR: Prisma.CarWhereInput[] = [
      { brand: { contains: word, mode: 'insensitive' } },
      { model: { contains: word, mode: 'insensitive' } },
    ];
    if (/^\d{4}$/.test(word)) OR.push({ year: Number(word) });
    return { OR };
  });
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

export function toListItem(car: CarWithList): CarListItemDto {
  return { ...baseFields(car), coverImage: car.images[0]?.path ?? null };
}

export function toDetail(car: CarWithDetail): CarDetailDto {
  const cover = car.images.find((img) => img.isCover) ?? car.images[0] ?? null;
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
