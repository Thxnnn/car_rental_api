import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CountryDto } from './dto/country.dto.js';


@Injectable()
export class CountriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** ประเทศทั้งหมด เรียงตามรหัส (ไว้ทำตัวเลือก filter) */
  async findAll(): Promise<CountryDto[]> {
    const countries = await this.prisma.country.findMany({
      orderBy: { code: 'asc' },
    });
    return countries.map((c) => ({ id: c.id, code: c.code }));
  }
}
