import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { CarStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  CarImageStorage,
  carFolderName,
  detectImageType,
  MAX_IMAGES_PER_CAR,
  type UploadedImage,
} from './car-image-storage.js';
import {
  detailInclude,
  listInclude,
  searchWhere,
  toDetail,
  toListItem,
} from './car.mapper.js';
import type {
  CarOptionInputDto,
  CreateCarDto,
  ListAdminCarsQueryDto,
  UpdateCarDto,
} from './dto/admin-car-input.dto.js';
import type {
  AdminCarDetailDto,
  AdminCarListItemDto,
  DeleteCarResultDto,
} from './dto/admin-car-response.dto.js';
import type { PaginatedDto } from './dto/car-response.dto.js';

const bookingCount = { _count: { select: { bookings: true } } } as const;

@Injectable()
export class AdminCarsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: CarImageStorage,
  ) {}

  /** รถทุกสถานะ · เรียงตามชื่อ (ยี่ห้อ แล้วรุ่น) A→Z */
  async findAll(
    query: ListAdminCarsQueryDto,
  ): Promise<PaginatedDto<AdminCarListItemDto>> {
    const { page, limit } = query;
    const where: Prisma.CarWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.search) where.AND = searchWhere(query.search);

    const [total, cars] = await this.prisma.$transaction([
      this.prisma.car.count({ where }),
      this.prisma.car.findMany({
        where,
        include: { ...listInclude, ...bookingCount },
        // ปีใหม่ก่อนเมื่อยี่ห้อ+รุ่นซ้ำ · id ต่อท้ายให้ลำดับคงที่ (pagination ไม่กระโดด)
        orderBy: [{ brand: 'asc' }, { model: 'asc' }, { year: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data: cars.map((car) =>
        Object.assign(toListItem(car), {
          status: car.status,
          bookingCount: car._count.bookings,
          createdAt: car.createdAt,
          updatedAt: car.updatedAt,
        }),
      ),
      meta: { page, limit, total },
    };
  }

  /** รายละเอียดรถ (รวม inactive) */
  async findOne(id: string): Promise<AdminCarDetailDto> {
    const car = await this.prisma.car.findUnique({
      where: { id },
      include: { ...detailInclude, ...bookingCount },
    });
    if (!car) throw new NotFoundException('Car not found');
    return Object.assign(toDetail(car), {
      status: car.status,
      countryIds: car.countries.map((c) => c.countryId).sort((a, b) => a - b),
      bookingCount: car._count.bookings,
      createdAt: car.createdAt,
      updatedAt: car.updatedAt,
    });
  }

  /** เพิ่มรถ พร้อมประเทศและ option (ถ้าส่งมา) ในคำสั่งเดียว */
  async create(dto: CreateCarDto): Promise<AdminCarDetailDto> {
    const countryIds = dto.countryIds ?? [];
    await this.assertCountriesExist(countryIds);

    const car = await this.prisma.car.create({
      data: {
        brand: dto.brand,
        model: dto.model,
        year: dto.year,
        seats: dto.seats,
        transmission: dto.transmission,
        fuelType: dto.fuelType,
        hourlyRate: dto.hourlyRate,
        dailyRate: dto.dailyRate,
        currency: dto.currency,
        timezone: dto.timezone,
        status: dto.status ?? CarStatus.available,
        descriptionTh: dto.descriptionTh ?? null,
        descriptionEn: dto.descriptionEn ?? null,
        countries: { create: countryIds.map((countryId) => ({ countryId })) },
        options: { create: (dto.options ?? []).map(toOptionData) },
      },
      select: { id: true },
    });
    return this.findOne(car.id);
  }

  /**
   * แก้เฉพาะ field ที่ส่งมา · เรทและ timezone ใหม่ใช้กับการจองครั้งต่อไป
   * การจองเดิมเก็บ snapshot ไว้แล้ว จึงไม่เปลี่ยน
   */
  async update(id: string, dto: UpdateCarDto): Promise<AdminCarDetailDto> {
    // field ที่ห้ามว่าง: null ถือว่าไม่ได้ส่ง (PartialType ปล่อย null ผ่าน validation)
    const data: Prisma.CarUpdateManyMutationInput = {
      brand: dto.brand ?? undefined,
      model: dto.model ?? undefined,
      year: dto.year ?? undefined,
      seats: dto.seats ?? undefined,
      transmission: dto.transmission ?? undefined,
      fuelType: dto.fuelType ?? undefined,
      hourlyRate: dto.hourlyRate ?? undefined,
      dailyRate: dto.dailyRate ?? undefined,
      currency: dto.currency ?? undefined,
      timezone: dto.timezone ?? undefined,
      status: dto.status ?? undefined,
      // คำอธิบาย: null หรือ "" = ล้าง · ไม่ส่ง = ไม่เปลี่ยน
      descriptionTh: dto.descriptionTh,
      descriptionEn: dto.descriptionEn,
    };
    const { count } = await this.prisma.car.updateMany({ where: { id }, data });
    if (count === 0) throw new NotFoundException('Car not found');
    return this.findOne(id);
  }

  /**
   * ลบรถ · ถ้าเคยมีการจอง (ทุกสถานะ) ลบไม่ได้เพราะประวัติและรายงานอ้างถึง
   * จึงตั้งเป็น inactive แทน (หายจากหน้าเว็บ จองใหม่ไม่ได้ การจองเดิมไม่เปลี่ยน)
   */
  async remove(id: string): Promise<DeleteCarResultDto> {
    const outcome = await this.prisma.$transaction(async (tx) => {
      await lockCar(tx, id);
      const bookings = await tx.booking.count({ where: { carId: id } });
      if (bookings > 0) {
        await tx.car.update({
          where: { id },
          data: { status: CarStatus.inactive },
        });
        return { result: 'deactivated' as const, imagePaths: [] };
      }
      const images = await tx.carImage.findMany({
        where: { carId: id },
        select: { path: true },
      });
      // รูป option ประเทศ ถูกลบตาม (ON DELETE CASCADE)
      await tx.car.delete({ where: { id } });
      return {
        result: 'deleted' as const,
        imagePaths: images.map((img) => img.path),
      };
    });

    // ลบไฟล์หลัง commit แล้วเท่านั้น (ถ้า transaction ล้ม รูปยังอยู่ครบ)
    await this.storage.removeAll(outcome.imagePaths);
    return { id, result: outcome.result };
  }

  /** ตั้งประเทศที่ขับไปได้ใหม่ทั้งชุด */
  async setCountries(
    id: string,
    countryIds: number[],
  ): Promise<AdminCarDetailDto> {
    await this.assertCountriesExist(countryIds);
    await this.prisma.$transaction(async (tx) => {
      // lock แถวรถ: PUT สองครั้งพร้อมกันจะทำทีละครั้ง ไม่ insert ซ้ำ
      await lockCar(tx, id);
      await tx.carCountry.deleteMany({ where: { carId: id } });
      await tx.carCountry.createMany({
        data: countryIds.map((countryId) => ({ carId: id, countryId })),
      });
    });
    return this.findOne(id);
  }

  /** ตั้ง option ใหม่ทั้งชุด (option เดิมถูกลบ id ใหม่ทั้งหมด) */
  async setOptions(
    id: string,
    options: CarOptionInputDto[],
  ): Promise<AdminCarDetailDto> {
    await this.prisma.$transaction(async (tx) => {
      await lockCar(tx, id);
      await tx.carOption.deleteMany({ where: { carId: id } });
      await tx.carOption.createMany({
        data: options.map((o) => ({ carId: id, ...toOptionData(o) })),
      });
    });
    return this.findOne(id);
  }

  /**
   * อัปโหลดรูป (jpg / png / webp) ต่อท้ายรูปเดิม
   * ถ้ารถยังไม่มีรูปปก รูปแรกที่อัปโหลดเป็นรูปปก
   */
  async addImages(
    id: string,
    files: UploadedImage[] | undefined,
  ): Promise<AdminCarDetailDto> {
    if (!files?.length) {
      throw new BadRequestException('No files uploaded (use field "files")');
    }
    const types = files.map((file) => {
      const ext = detectImageType(file.buffer);
      if (!ext) {
        throw new BadRequestException(
          `${file.originalname} is not a JPEG, PNG or WebP image`,
        );
      }
      return ext;
    });

    const paths: string[] = [];
    try {
      await this.prisma.$transaction(
        async (tx) => {
          // lock รถไว้ระหว่างเขียนไฟล์: อัปโหลดรถคันเดียวกันพร้อมกันจะทำทีละครั้ง เลขไฟล์ไม่ชน
          const car = await lockCar(tx, id);
          const existing = await tx.carImage.findMany({
            where: { carId: id },
            select: { isCover: true, sortOrder: true },
          });
          if (existing.length + files.length > MAX_IMAGES_PER_CAR) {
            throw new BadRequestException(
              `A car can have at most ${MAX_IMAGES_PER_CAR} images (it has ${existing.length})`,
            );
          }

          // uploads/cars/<ยี่ห้อ_รุ่น>/<ยี่ห้อ_รุ่น>_<เลข>.<ext>
          paths.push(
            ...(await this.storage.saveAll(
              carFolderName(car.brand, car.model),
              files.map((file, i) => ({ buffer: file.buffer, ext: types[i] })),
            )),
          );

          const hasCover = existing.some((img) => img.isCover);
          const start =
            existing.reduce((max, img) => Math.max(max, img.sortOrder), -1) + 1;
          await tx.carImage.createMany({
            data: paths.map((path, i) => ({
              carId: id,
              path,
              isCover: !hasCover && i === 0,
              sortOrder: start + i,
            })),
          });
        },
        // เขียนไฟล์สูงสุด 10 × 5 MB ใน transaction · ค่าเริ่มต้นของ Prisma (5 วินาที) อาจไม่พอบน disk ช้า
        { timeout: 30_000 },
      );
    } catch (error) {
      // ไม่ได้บันทึกลง DB → ลบไฟล์ที่เขียนไปแล้ว ไม่ให้ค้าง
      await this.storage.removeAll(paths);
      throw error;
    }
    return this.findOne(id);
  }

  /** ลบรูป · ถ้าเป็นรูปปก รูปถัดไปตามลำดับจะเป็นรูปปกแทน */
  async removeImage(id: string, imageId: string): Promise<AdminCarDetailDto> {
    const removed = await this.prisma.$transaction(async (tx) => {
      await lockCar(tx, id);
      const image = await tx.carImage.findFirst({
        where: { id: imageId, carId: id },
      });
      if (!image) throw new NotFoundException('Image not found');
      await tx.carImage.delete({ where: { id: image.id } });

      if (image.isCover) {
        const next = await tx.carImage.findFirst({
          where: { carId: id },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
          select: { id: true },
        });
        if (next) {
          await tx.carImage.update({
            where: { id: next.id },
            data: { isCover: true },
          });
        }
      }
      return image;
    });

    await this.storage.remove(removed.path);
    return this.findOne(id);
  }

  /** ทุก id ต้องมีในตาราง countries ไม่งั้น 400 */
  private async assertCountriesExist(countryIds: number[]): Promise<void> {
    if (countryIds.length === 0) return;
    const found = await this.prisma.country.findMany({
      where: { id: { in: countryIds } },
      select: { id: true },
    });
    const known = new Set(found.map((c) => c.id));
    const unknown = countryIds.filter((cid) => !known.has(cid));
    if (unknown.length > 0) {
      throw new BadRequestException(`Unknown country id: ${unknown.join(', ')}`);
    }
  }
}

/**
 * lock แถวรถจนจบ transaction (SELECT ... FOR UPDATE) และเช็กว่ามีรถคันนี้
 * คำสั่งที่แก้รถคันเดียวกันพร้อมกันจะรอกันทีละคำสั่ง
 */
async function lockCar(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<{ brand: string; model: string }> {
  const rows = await tx.$queryRaw<{ brand: string; model: string }[]>`
    SELECT brand, model FROM cars WHERE id = ${id}::uuid FOR UPDATE`;
  if (rows.length === 0) throw new NotFoundException('Car not found');
  return rows[0];
}

function toOptionData(option: CarOptionInputDto) {
  return { labelTh: option.labelTh, labelEn: option.labelEn };
}
