import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminCarsService } from './admin-cars.service.js';
import { CarImageStorage, detectImageType } from './car-image-storage.js';
import { ListAdminCarsQueryDto } from './dto/admin-car-input.dto.js';

const CAR_ID = '11111111-1111-1111-1111-111111111111';

const carRow = {
  id: CAR_ID,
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
  status: 'inactive',
  descriptionTh: null,
  descriptionEn: null,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  updatedAt: new Date('2026-12-02T00:00:00Z'),
  countries: [
    { countryId: 3, country: { id: 3, code: 'TH' } },
    { countryId: 1, country: { id: 1, code: 'LA' } },
  ],
  options: [],
  images: [],
  _count: { bookings: 2 },
};

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);

function file(buffer: Buffer, originalname = 'a.jpg') {
  return { buffer, originalname, size: buffer.length };
}

describe('AdminCarsService', () => {
  let service: AdminCarsService;
  const prisma = {
    car: {
      count: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    country: { findMany: vi.fn() },
    booking: { count: vi.fn() },
    carCountry: { deleteMany: vi.fn(), createMany: vi.fn() },
    carOption: { deleteMany: vi.fn(), createMany: vi.fn() },
    carImage: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      createMany: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    $queryRaw: vi.fn(),
    // array → รันทุกคำสั่ง · function → ส่ง prisma ตัวเดียวกันเป็น tx
    $transaction: vi.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(prisma)
        : Promise.all(arg as Promise<unknown>[]),
    ),
  };
  const storage = {
    saveAll: vi.fn(),
    remove: vi.fn(),
    removeAll: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    // ค่าเริ่มต้น: มีรถคันนี้ (lock สำเร็จ) และ findOne หาเจอ
    prisma.$queryRaw.mockResolvedValue([{ brand: 'Toyota', model: 'Yaris Ativ' }]);
    prisma.car.findUnique.mockResolvedValue(carRow);
    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminCarsService,
        { provide: PrismaService, useValue: prisma },
        { provide: CarImageStorage, useValue: storage },
      ],
    }).compile();
    service = moduleRef.get(AdminCarsService);
  });

  describe('findAll', () => {
    it('lists every status by default, sorted by name, with status and booking count', async () => {
      prisma.car.count.mockResolvedValue(1);
      prisma.car.findMany.mockResolvedValue([{ ...carRow, images: [] }]);

      const result = await service.findAll(new ListAdminCarsQueryDto());

      const args = prisma.car.findMany.mock.calls[0][0];
      expect(args.where).toEqual({});
      expect(args.orderBy).toEqual([
        { brand: 'asc' },
        { model: 'asc' },
        { year: 'desc' },
        { id: 'asc' },
      ]);
      expect(result.meta).toEqual({ page: 1, limit: 20, total: 1 });
      expect(result.data[0]).toMatchObject({
        id: CAR_ID,
        status: 'inactive',
        bookingCount: 2,
        coverImage: null,
        countries: ['LA', 'TH'],
      });
    });

    it('filters by status and search words', async () => {
      prisma.car.count.mockResolvedValue(0);
      prisma.car.findMany.mockResolvedValue([]);

      await service.findAll(
        Object.assign(new ListAdminCarsQueryDto(), { status: 'available', search: 'yaris' }),
      );

      const where = prisma.car.findMany.mock.calls[0][0].where;
      expect(where.status).toBe('available');
      expect(where.AND).toHaveLength(1);
      expect(prisma.car.count.mock.calls[0][0].where).toEqual(where);
    });
  });

  describe('findOne', () => {
    it('returns inactive cars with sorted country ids', async () => {
      const car = await service.findOne(CAR_ID);

      expect(prisma.car.findUnique.mock.calls[0][0].where).toEqual({ id: CAR_ID });
      expect(car.status).toBe('inactive');
      expect(car.countryIds).toEqual([1, 3]);
      expect(car.bookingCount).toBe(2);
    });

    it('throws 404 when the car does not exist', async () => {
      prisma.car.findUnique.mockResolvedValue(null);

      await expect(service.findOne(CAR_ID)).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const dto = {
      brand: 'Toyota',
      model: 'Yaris',
      year: 2024,
      seats: 5,
      transmission: 'auto' as const,
      fuelType: 'petrol' as const,
      hourlyRate: 10000,
      dailyRate: 150000,
      currency: 'THB',
      timezone: 'Asia/Bangkok',
    };

    it('creates an available car with its countries and options', async () => {
      prisma.country.findMany.mockResolvedValue([{ id: 1 }, { id: 3 }]);
      prisma.car.create.mockResolvedValue({ id: CAR_ID });

      await service.create({
        ...dto,
        countryIds: [1, 3],
        options: [{ labelTh: 'บลูทูธ', labelEn: 'Bluetooth' }],
      });

      const data = prisma.car.create.mock.calls[0][0].data;
      expect(data.status).toBe('available');
      expect(data.descriptionTh).toBeNull();
      expect(data.countries).toEqual({ create: [{ countryId: 1 }, { countryId: 3 }] });
      expect(data.options).toEqual({
        create: [{ labelTh: 'บลูทูธ', labelEn: 'Bluetooth' }],
      });
    });

    it('rejects unknown country ids without creating the car', async () => {
      prisma.country.findMany.mockResolvedValue([{ id: 1 }]);

      await expect(service.create({ ...dto, countryIds: [1, 9] })).rejects.toThrow(
        new BadRequestException('Unknown country id: 9'),
      );
      expect(prisma.car.create).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('ignores null for required fields and clears descriptions with null', async () => {
      prisma.car.updateMany.mockResolvedValue({ count: 1 });

      await service.update(CAR_ID, {
        brand: null as unknown as string,
        dailyRate: 200000,
        descriptionTh: null,
      });

      const { where, data } = prisma.car.updateMany.mock.calls[0][0];
      expect(where).toEqual({ id: CAR_ID });
      expect(data.brand).toBeUndefined();
      expect(data.dailyRate).toBe(200000);
      expect(data.descriptionTh).toBeNull();
      expect(data.descriptionEn).toBeUndefined();
    });

    it('throws 404 when nothing was updated', async () => {
      prisma.car.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.update(CAR_ID, { seats: 4 })).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deactivates instead of deleting when the car has bookings', async () => {
      prisma.booking.count.mockResolvedValue(1);

      const result = await service.remove(CAR_ID);

      expect(result).toEqual({ id: CAR_ID, result: 'deactivated' });
      expect(prisma.car.update).toHaveBeenCalledWith({
        where: { id: CAR_ID },
        data: { status: 'inactive' },
      });
      expect(prisma.car.delete).not.toHaveBeenCalled();
      expect(storage.removeAll).toHaveBeenCalledWith([]);
    });

    it('deletes the car and its image files when it has no bookings', async () => {
      prisma.booking.count.mockResolvedValue(0);
      prisma.carImage.findMany.mockResolvedValue([{ path: '/uploads/cars/a.jpg' }]);

      const result = await service.remove(CAR_ID);

      expect(result).toEqual({ id: CAR_ID, result: 'deleted' });
      expect(prisma.car.delete).toHaveBeenCalledWith({ where: { id: CAR_ID } });
      expect(storage.removeAll).toHaveBeenCalledWith(['/uploads/cars/a.jpg']);
    });

    it('throws 404 when the car does not exist', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(service.remove(CAR_ID)).rejects.toThrow(NotFoundException);
      expect(prisma.booking.count).not.toHaveBeenCalled();
    });
  });

  describe('setCountries / setOptions', () => {
    it('replaces the whole set of countries', async () => {
      prisma.country.findMany.mockResolvedValue([{ id: 2 }]);

      await service.setCountries(CAR_ID, [2]);

      expect(prisma.carCountry.deleteMany).toHaveBeenCalledWith({ where: { carId: CAR_ID } });
      expect(prisma.carCountry.createMany).toHaveBeenCalledWith({
        data: [{ carId: CAR_ID, countryId: 2 }],
      });
    });

    it('replaces the whole set of options', async () => {
      await service.setOptions(CAR_ID, [{ labelTh: 'เบาะเด็ก', labelEn: 'Child seat' }]);

      expect(prisma.carOption.deleteMany).toHaveBeenCalledWith({ where: { carId: CAR_ID } });
      expect(prisma.carOption.createMany).toHaveBeenCalledWith({
        data: [{ carId: CAR_ID, labelTh: 'เบาะเด็ก', labelEn: 'Child seat' }],
      });
    });

    it('throws 404 for a missing car', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(service.setOptions(CAR_ID, [])).rejects.toThrow(NotFoundException);
      expect(prisma.carOption.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('addImages', () => {
    it('rejects a request with no files', async () => {
      await expect(service.addImages(CAR_ID, [])).rejects.toThrow(BadRequestException);
    });

    it('rejects files that are not images before writing anything', async () => {
      await expect(
        service.addImages(CAR_ID, [file(JPEG), file(Buffer.from('<html>'), 'x.jpg')]),
      ).rejects.toThrow(new BadRequestException('x.jpg is not a JPEG, PNG or WebP image'));
      expect(storage.saveAll).not.toHaveBeenCalled();
    });

    it('saves into a folder named after the car and appends after existing images', async () => {
      storage.saveAll.mockResolvedValue([
        '/uploads/cars/Toyota_Yaris_Ativ/Toyota_Yaris_Ativ_1.jpg',
        '/uploads/cars/Toyota_Yaris_Ativ/Toyota_Yaris_Ativ_2.png',
      ]);
      prisma.carImage.findMany.mockResolvedValue([{ isCover: false, sortOrder: 4 }]);

      await service.addImages(CAR_ID, [file(JPEG), file(PNG, 'b.png')]);

      expect(storage.saveAll).toHaveBeenCalledWith('Toyota_Yaris_Ativ', [
        { buffer: JPEG, ext: '.jpg' },
        { buffer: PNG, ext: '.png' },
      ]);
      expect(prisma.carImage.createMany).toHaveBeenCalledWith({
        data: [
          {
            carId: CAR_ID,
            path: '/uploads/cars/Toyota_Yaris_Ativ/Toyota_Yaris_Ativ_1.jpg',
            isCover: true,
            sortOrder: 5,
          },
          {
            carId: CAR_ID,
            path: '/uploads/cars/Toyota_Yaris_Ativ/Toyota_Yaris_Ativ_2.png',
            isCover: false,
            sortOrder: 6,
          },
        ],
      });
      expect(storage.removeAll).not.toHaveBeenCalled();
    });

    it('keeps the existing cover', async () => {
      storage.saveAll.mockResolvedValue(['/uploads/cars/T/T_2.jpg']);
      prisma.carImage.findMany.mockResolvedValue([{ isCover: true, sortOrder: 0 }]);

      await service.addImages(CAR_ID, [file(JPEG)]);

      expect(prisma.carImage.createMany.mock.calls[0][0].data[0].isCover).toBe(false);
    });

    it('writes nothing when the car already has too many images', async () => {
      prisma.carImage.findMany.mockResolvedValue(
        Array.from({ length: 20 }, (_, i) => ({ isCover: i === 0, sortOrder: i })),
      );

      await expect(service.addImages(CAR_ID, [file(JPEG)])).rejects.toThrow(BadRequestException);
      expect(storage.saveAll).not.toHaveBeenCalled();
      expect(prisma.carImage.createMany).not.toHaveBeenCalled();
    });

    it('writes nothing when the car does not exist', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await expect(service.addImages(CAR_ID, [file(JPEG)])).rejects.toThrow(NotFoundException);
      expect(storage.saveAll).not.toHaveBeenCalled();
    });

    it('removes the written files when saving rows fails', async () => {
      storage.saveAll.mockResolvedValue(['/uploads/cars/T/T_1.jpg']);
      prisma.carImage.findMany.mockResolvedValue([]);
      prisma.carImage.createMany.mockRejectedValueOnce(new Error('db down'));

      await expect(service.addImages(CAR_ID, [file(JPEG)])).rejects.toThrow('db down');
      expect(storage.removeAll).toHaveBeenCalledWith(['/uploads/cars/T/T_1.jpg']);
    });
  });

  describe('removeImage', () => {
    const IMAGE_ID = '22222222-2222-2222-2222-222222222222';

    it('deletes the image, its file, and promotes the next image to cover', async () => {
      prisma.carImage.findFirst
        .mockResolvedValueOnce({ id: IMAGE_ID, carId: CAR_ID, path: '/uploads/cars/a.jpg', isCover: true })
        .mockResolvedValueOnce({ id: 'next' });

      await service.removeImage(CAR_ID, IMAGE_ID);

      expect(prisma.carImage.findFirst.mock.calls[0][0].where).toEqual({ id: IMAGE_ID, carId: CAR_ID });
      expect(prisma.carImage.delete).toHaveBeenCalledWith({ where: { id: IMAGE_ID } });
      expect(prisma.carImage.update).toHaveBeenCalledWith({
        where: { id: 'next' },
        data: { isCover: true },
      });
      expect(storage.remove).toHaveBeenCalledWith('/uploads/cars/a.jpg');
    });

    it('does not change the cover when a non-cover image is deleted', async () => {
      prisma.carImage.findFirst.mockResolvedValueOnce({
        id: IMAGE_ID,
        carId: CAR_ID,
        path: '/uploads/cars/a.jpg',
        isCover: false,
      });

      await service.removeImage(CAR_ID, IMAGE_ID);

      expect(prisma.carImage.update).not.toHaveBeenCalled();
    });

    it('throws 404 when the image belongs to another car or does not exist', async () => {
      prisma.carImage.findFirst.mockResolvedValue(null);

      await expect(service.removeImage(CAR_ID, IMAGE_ID)).rejects.toThrow(
        new NotFoundException('Image not found'),
      );
      expect(storage.remove).not.toHaveBeenCalled();
    });
  });
});

describe('detectImageType', () => {
  it('recognises jpeg, png and webp by their first bytes', () => {
    expect(detectImageType(JPEG)).toBe('.jpg');
    expect(detectImageType(PNG)).toBe('.png');
    expect(detectImageType(WEBP)).toBe('.webp');
  });

  it('rejects anything else', () => {
    expect(detectImageType(Buffer.from('GIF89a'))).toBeNull();
    expect(detectImageType(Buffer.from('<svg></svg>'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
  });
});
