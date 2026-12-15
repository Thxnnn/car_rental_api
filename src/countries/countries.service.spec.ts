import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { CountriesService } from './countries.service.js';

describe('CountriesService', () => {
  let service: CountriesService;
  const prisma = { country: { findMany: vi.fn() } };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [CountriesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(CountriesService);
  });

  it('returns id and code only, sorted by code', async () => {
    prisma.country.findMany.mockResolvedValue([
      { id: 1, code: 'TH' },
      { id: 3, code: 'MY' },
    ]);

    const result = await service.findAll();

    expect(prisma.country.findMany).toHaveBeenCalledWith({ orderBy: { code: 'asc' } });
    expect(result).toEqual([
      { id: 1, code: 'TH' },
      { id: 3, code: 'MY' },
    ]);
  });

  it('returns an empty list when there are no countries', async () => {
    prisma.country.findMany.mockResolvedValue([]);

    await expect(service.findAll()).resolves.toEqual([]);
  });
});
