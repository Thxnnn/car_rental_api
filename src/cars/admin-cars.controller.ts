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
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminPolicy } from '../auth/admin.policy.js';
import { AdminCarsService } from './admin-cars.service.js';
import {
  MAX_FILES_PER_UPLOAD,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_CAR,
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
@ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
@ApiForbiddenResponse({ description: 'ไม่ใช่แอดมิน' })
@Can(AdminPolicy, 'access')
@Controller('admin/cars')
export class AdminCarsController {
  constructor(private readonly cars: AdminCarsService) {}

  @Get()
  @ApiOperation({ summary: 'รายการรถทุกสถานะ (เรียงตามยี่ห้อ แล้วรุ่น A→Z) · กรองด้วย ?status= ค้นหาด้วย ?search=' })
  @ApiOkResponse({ type: AdminCarListResponseDto })
  @ApiBadRequestResponse({ description: 'query ผิด' })
  findAll(@Query() query: ListAdminCarsQueryDto): Promise<AdminCarListResponseDto> {
    return this.cars.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'รายละเอียดรถ (รวม inactive)' })
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้' })
  findOne(@Param('id', carIdPipe) id: string): Promise<AdminCarDetailDto> {
    return this.cars.findOne(id);
  }

  @Post()
  @ApiOperation({
    summary: 'เพิ่มรถ',
    description: 'ใส่ countryIds และ options มาพร้อมกันได้ · รูปอัปโหลดแยกที่ POST /admin/cars/:id/images',
  })
  @ApiCreatedResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse({ description: 'body ผิด หรือมี country id ที่ไม่มีอยู่' })
  create(@Body() dto: CreateCarDto): Promise<AdminCarDetailDto> {
    return this.cars.create(dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'แก้ไขรถ (ส่งเฉพาะ field ที่จะแก้)',
    description:
      'เรทใหม่ใช้กับการจองครั้งต่อไป การจองเดิมไม่เปลี่ยน · status = inactive คือปิดให้เช่า (การจองที่มีอยู่ไม่เปลี่ยน)',
  })
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse({ description: 'body ผิด' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้' })
  update(
    @Param('id', carIdPipe) id: string,
    @Body() dto: UpdateCarDto,
  ): Promise<AdminCarDetailDto> {
    return this.cars.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'ลบรถ',
    description:
      'ไม่เคยมีการจอง → ลบจริงพร้อมรูป (result = deleted) · เคยมีการจอง → ตั้งเป็น inactive แทน (result = deactivated)',
  })
  @ApiOkResponse({ type: DeleteCarResultDto })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้' })
  remove(@Param('id', carIdPipe) id: string): Promise<DeleteCarResultDto> {
    return this.cars.remove(id);
  }

  @Put(':id/countries')
  @ApiOperation({ summary: 'ตั้งประเทศที่ขับไปได้ใหม่ทั้งชุด' })
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse({ description: 'body ผิด หรือมี country id ที่ไม่มีอยู่' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้' })
  setCountries(
    @Param('id', carIdPipe) id: string,
    @Body() dto: SetCarCountriesDto,
  ): Promise<AdminCarDetailDto> {
    return this.cars.setCountries(id, dto.countryIds);
  }

  @Put(':id/options')
  @ApiOperation({ summary: 'ตั้ง option ใหม่ทั้งชุด' })
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiBadRequestResponse({ description: 'body ผิด' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้' })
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
  @ApiOperation({
    summary: 'อัปโหลดรูป (multipart field "files")',
    description: `jpg / png / webp · ไฟล์ละไม่เกิน ${MAX_IMAGE_BYTES / 1024 / 1024} MB · ครั้งละไม่เกิน ${MAX_FILES_PER_UPLOAD} ไฟล์ · รถหนึ่งคันไม่เกิน ${MAX_IMAGES_PER_CAR} รูป · ถ้ายังไม่มีรูปปก รูปแรกเป็นรูปปก`,
  })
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
  @ApiBadRequestResponse({
    description: 'ไม่มีไฟล์ ไม่ใช่รูป jpg/png/webp ส่งเกินจำนวน หรือรูปของรถเกินจำนวน',
  })
  @ApiPayloadTooLargeResponse({ description: 'ไฟล์ใหญ่เกิน' })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้' })
  addImages(
    @Param('id', carIdPipe) id: string,
    @UploadedFiles() files: UploadedImage[] | undefined,
  ): Promise<AdminCarDetailDto> {
    return this.cars.addImages(id, files);
  }

  @Delete(':id/images/:imageId')
  @ApiOperation({ summary: 'ลบรูป · ถ้าเป็นรูปปก รูปถัดไปจะเป็นรูปปกแทน' })
  @ApiOkResponse({ type: AdminCarDetailDto })
  @ApiNotFoundResponse({ description: 'ไม่มีรถคันนี้ หรือไม่มีรูปนี้ในรถคันนี้' })
  removeImage(
    @Param('id', carIdPipe) id: string,
    @Param('imageId', imageIdPipe) imageId: string,
  ): Promise<AdminCarDetailDto> {
    return this.cars.removeImage(id, imageId);
  }
}
