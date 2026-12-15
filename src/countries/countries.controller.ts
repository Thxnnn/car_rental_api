import { Controller, Get } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CountriesService } from './countries.service.js';
import { CountryDto } from './dto/country.dto.js';

@ApiTags('Countries')
@Public()
@Controller('countries')
export class CountriesController {
  constructor(private readonly countries: CountriesService) {}

  @Get()
  @ApiOperation({ summary: 'ประเทศทั้งหมด (ไว้ทำตัวเลือก filter)' })
  @ApiOkResponse({ type: [CountryDto] })
  findAll(): Promise<CountryDto[]> {
    return this.countries.findAll();
  }
}
