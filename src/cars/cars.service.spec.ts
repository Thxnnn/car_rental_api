import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { CarsService } from './cars.service.js';
import { ListCarsQueryDto } from './dto/list-cars-query.dto.js';

const carRow = {
  id: '11111111-1111-1111-1111-111111111111',
  brand: 'Toyota',
  model: 'Yaris',
  year: 2024,
  seats: 5,
  transmission: 'auto',
  fuelType: 'petrol',
  hourlyRate: 10000,
  dailyRate: 150000,
  currency: 'THB',
  timezone: 'Asia/Bangkok',
  status: 'available',
  descriptionTh: 'รถใหม่',
  descriptionEn: 'New car',
  createdAt: new Date(),
  updatedAt: new Date(),
  countries: [{ country: { id: 2, code: 'MY' } }, { country: { id: 1, code: 'TH' } }],
};

function query(overrides: Partial<ListCarsQueryDto> = {}): ListCarsQueryDto {
  return Object.assign(new ListCarsQueryDto(), overrides);
}

describe('CarsService', () => {
  let service: CarsService;
  const prisma = {
    car: { count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn() },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [CarsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(CarsService);
  });

  describe('findAll', () => {
    it('lists only available cars, by brand then model, page 1 of 20 by default', async () => {
      prisma.car.count.mockResolvedValue(0);
      prisma.car.findMany.mockResolvedValue([]);

      const result = await service.findAll(query());

      expect(result).toEqual({ data: [], meta: { page: 1, limit: 20, total: 0 } });
      const args = prisma.car.findMany.mock.calls[0][0];
      expect(args.where).toEqual({ status: 'available' });
      expect(args.orderBy).toEqual([{ brand: 'asc' }, { model: 'asc' }, { id: 'asc' }]);
      expect(args.skip).toBe(0);
      expect(args.take).toBe(20);
    });

    it('applies every filter, sort and page', async () => {
      prisma.car.count.mockResolvedValue(0);
      prisma.car.findMany.mockResolvedValue([]);

      await service.findAll(
        query({
          country: 'TH',
          minPrice: 100000,
          maxPrice: 200000,
          seats: 5,
          transmission: 'auto',
          sort: 'dailyRate',
          order: 'desc',
          page: 3,
          limit: 10,
        }),
      );

      const args = prisma.car.findMany.mock.calls[0][0];
      expect(args.where).toEqual({
        status: 'available',
        countries: { some: { country: { code: 'TH' } } },
        dailyRate: { gte: 100000, lte: 200000 },
        seats: { gte: 5 },
        transmission: 'auto',
      });
      expect(prisma.car.count.mock.calls[0][0].where).toEqual(args.where);
      expect(args.orderBy).toEqual([{ dailyRate: 'desc' }, { id: 'asc' }]);
      expect(args.skip).toBe(20);
      expect(args.take).toBe(10);
    });

    it('searches every word in brand, model or year, case-insensitive', async () => {
      prisma.car.count.mockResolvedValue(0);
      prisma.car.findMany.mockResolvedValue([]);

      await service.findAll(query({ search: 'TOYO yaris 2024' }));

      const where = prisma.car.findMany.mock.calls[0][0].where;
      const text = (word: string) => [
        { brand: { contains: word, mode: 'insensitive' } },
        { model: { contains: word, mode: 'insensitive' } },
      ];
      expect(where.AND).toEqual([
        { OR: text('TOYO') },
        { OR: text('yaris') },
        { OR: [...text('2024'), { year: 2024 }] },
      ]);
      expect(prisma.car.count.mock.calls[0][0].where).toEqual(where);
    });

    it('sorts by brand then model in the given order', async () => {
      prisma.car.count.mockResolvedValue(0);
      prisma.car.findMany.mockResolvedValue([]);

      await service.findAll(query({ sort: 'name', order: 'desc' }));

      expect(prisma.car.findMany.mock.calls[0][0].orderBy).toEqual([
        { brand: 'desc' },
        { model: 'desc' },
        { id: 'asc' },
      ]);
    });

    it('sorts ascending when sort is given without order', async () => {
      prisma.car.count.mockResolvedValue(0);
      prisma.car.findMany.mockResolvedValue([]);

      await service.findAll(query({ sort: 'dailyRate' }));

      expect(prisma.car.findMany.mock.calls[0][0].orderBy[0]).toEqual({ dailyRate: 'asc' });
    });

    it('maps rows to list items with cover image and sorted country codes', async () => {
      prisma.car.count.mockResolvedValue(2);
      prisma.car.findMany.mockResolvedValue([
        { ...carRow, images: [{ id: 'i1', path: '/uploads/cars/a.jpg', isCover: true, sortOrder: 0 }] },
        { ...carRow, id: 'no-image', images: [] },
      ]);

      const { data, meta } = await service.findAll(query());

      expect(meta.total).toBe(2);
      expect(data[0]).toEqual({
        id: carRow.id,
        brand: 'Toyota',
        model: 'Yaris',
        year: 2024,
        seats: 5,
        transmission: 'auto',
        fuelType: 'petrol',
        hourlyRate: 10000,
        dailyRate: 150000,
        currency: 'THB',
        timezone: 'Asia/Bangkok',
        coverImage: '/uploads/cars/a.jpg',
        countries: ['MY', 'TH'],
      });
      expect(data[0]).not.toHaveProperty('status');
      expect(data[1].coverImage).toBeNull();
    });
  });

  describe('findOne', () => {
    it('returns details with options and images', async () => {
      prisma.car.findFirst.mockResolvedValue({
        ...carRow,
        options: [{ id: 'o1', carId: carRow.id, labelTh: 'กล้องถอยหลัง', labelEn: 'Rear camera' }],
        images: [
          { id: 'i1', carId: carRow.id, path: '/a.jpg', isCover: false, sortOrder: 0 },
          { id: 'i2', carId: carRow.id, path: '/b.jpg', isCover: true, sortOrder: 1 },
        ],
      });

      const car = await service.findOne(carRow.id);

      expect(prisma.car.findFirst.mock.calls[0][0].where).toEqual({
        id: carRow.id,
        status: 'available',
      });
      expect(car.coverImage).toBe('/b.jpg');
      expect(car.descriptionTh).toBe('รถใหม่');
      expect(car.options).toEqual([{ id: 'o1', labelTh: 'กล้องถอยหลัง', labelEn: 'Rear camera' }]);
      expect(car.images).toEqual([
        { id: 'i1', path: '/a.jpg', isCover: false, sortOrder: 0 },
        { id: 'i2', path: '/b.jpg', isCover: true, sortOrder: 1 },
      ]);
    });

    it('throws 404 when the car is missing or inactive', async () => {
      prisma.car.findFirst.mockResolvedValue(null);

      await expect(service.findOne(carRow.id)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
