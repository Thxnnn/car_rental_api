import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminPolicy } from '../auth/admin.policy.js';
import { AdminCarsService } from './admin-cars.service.js';
import {
  MAX_FILES_PER_UPLOAD,
  MAX_IMAGE_BYTES,
  type UploadedImage,
} from './car-image-storage.js';
import {
  CreateCarDto,
  ListAdminCarsQueryDto,
  SetCarCountriesDto,
  SetCarOptionsDto,
  UpdateCarDto,
} from './dto/admin-car-input.dto.js';
import {
  AdminCarDetailDto,
  AdminCarListResponseDto,
  DeleteCarResultDto,
} from './dto/admin-car-response.dto.js';

// id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหาไม่เจอ
const carIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException('Car not found'),
});
const imageIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException('Image not found'),
});

// แอดมินเท่านั้น: ไม่ login → 401 · login แล้วแต่ไม่ใช่ admin → 403
@ApiTags('Admin: cars')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@Can(AdminPolicy, 'access')
@Controller('admin/cars')
export class AdminCarsController {
  constructor(private readonly cars: AdminCarsService) {}

  @Get()
  @ApiOkResponse({ type: AdminCarListResponseDto })
  @ApiBadRequestResponse()
  findAll(
    @Query() query: ListAdminCarsQueryDto,
  ): Promise<AdminCarListResponseDto> {
    return this.cars.findAll(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiNotFoundResponse()
  findOne(@Param('id', carIdPipe) id: string): Promise<AdminCarDetailDto> {
    return this.cars.findOne(id);
  }

  @Post()
  @ApiCreatedResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse()
  create(@Body() dto: CreateCarDto): Promise<AdminCarDetailDto> {
    return this.cars.create(dto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  update(
    @Param('id', carIdPipe) id: string,
    @Body() dto: UpdateCarDto,
  ): Promise<AdminCarDetailDto> {
    return this.cars.update(id, dto);
  }

  @Delete(':id')
  @ApiOkResponse({ type: DeleteCarResultDto })
  @ApiNotFoundResponse()
  remove(@Param('id', carIdPipe) id: string): Promise<DeleteCarResultDto> {
    return this.cars.remove(id);
  }

  @Put(':id/countries')
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  setCountries(
    @Param('id', carIdPipe) id: string,
    @Body() dto: SetCarCountriesDto,
  ): Promise<AdminCarDetailDto> {
    return this.cars.setCountries(id, dto.countryIds);
  }

  @Put(':id/options')
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  setOptions(
    @Param('id', carIdPipe) id: string,
    @Body() dto: SetCarOptionsDto,
  ): Promise<AdminCarDetailDto> {
    return this.cars.setOptions(id, dto.options);
  }

  @Post(':id/images')
  @UseInterceptors(
    // ไม่ระบุ storage → multer เก็บในหน่วยความจำ ตรวจชนิดไฟล์ก่อนเขียนลง disk
    FilesInterceptor('files', MAX_FILES_PER_UPLOAD, {
      limits: { fileSize: MAX_IMAGE_BYTES, files: MAX_FILES_PER_UPLOAD },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['files'],
      properties: {
        files: { type: 'array', items: { type: 'string', format: 'binary' } },
      },
    },
  })
  @ApiCreatedResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse()
  @ApiPayloadTooLargeResponse()
  @ApiNotFoundResponse()
  addImages(
    @Param('id', carIdPipe) id: string,
    @UploadedFiles() files: UploadedImage[] | undefined,
  ): Promise<AdminCarDetailDto> {
    return this.cars.addImages(id, files);
  }

  @Delete(':id/images/:imageId')
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiNotFoundResponse()
  removeImage(
    @Param('id', carIdPipe) id: string,
    @Param('imageId', imageIdPipe) imageId: string,
  ): Promise<AdminCarDetailDto> {
    return this.cars.removeImage(id, imageId);
  }
}
