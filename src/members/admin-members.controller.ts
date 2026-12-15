import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminPolicy } from '../auth/admin.policy.js';
import type { AuthUser } from '../users/user.types.js';
import { ListMembersQueryDto } from './dto/list-members-query.dto.js';
import {
  CreateAdminDto,
  UpdateMemberStatusDto,
} from './dto/member-actions.dto.js';
import {
  MemberDetailDto,
  MemberDto,
  MemberListResponseDto,
} from './dto/member-response.dto.js';
import { MembersService } from './members.service.js';

// แอดมินเท่านั้น: ไม่ login → 401 · login แล้วแต่ไม่ใช่ admin → 403
@ApiTags('Admin: members')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
@ApiForbiddenResponse({ description: 'ไม่ใช่แอดมิน' })
@Can(AdminPolicy, 'access')
@Controller('admin/members')
export class AdminMembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @ApiOperation({ summary: 'รายการสมาชิก (สมัครล่าสุดก่อน) · ค้นหาด้วย ?search=' })
  @ApiOkResponse({ type: MemberListResponseDto })
  findAll(@Query() query: ListMembersQueryDto): Promise<MemberListResponseDto> {
    return this.members.findAll(query);
  }

  // id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหาไม่เจอ
  @Get(':id')
  @ApiOperation({ summary: 'รายละเอียดสมาชิก + ประวัติการจอง' })
  @ApiOkResponse({ type: MemberDetailDto })
  @ApiNotFoundResponse({ description: 'ไม่มีสมาชิกนี้' })
  findOne(
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new NotFoundException('Member not found'),
      }),
    )
    id: string,
  ): Promise<MemberDetailDto> {
    return this.members.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'สร้างบัญชีแอดมินใหม่' })
  @ApiCreatedResponse({ type: MemberDto })
  @ApiBadRequestResponse({ description: 'body ผิด' })
  @ApiConflictResponse({ description: 'email นี้สมัครแล้ว' })
  createAdmin(@Body() dto: CreateAdminDto): Promise<MemberDto> {
    return this.members.createAdmin(dto);
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'ระงับ / เปิดใช้งานสมาชิก',
    description:
      'ระงับแล้ว login ไม่ได้ และ token เดิมใช้ไม่ได้ทันที · ไม่ลบข้อมูล ประวัติการจองยังอยู่ · เปลี่ยนสถานะตัวเองไม่ได้',
  })
  @ApiOkResponse({ type: MemberDto })
  @ApiBadRequestResponse({
    description: 'body ผิด หรือพยายามเปลี่ยนสถานะตัวเอง',
  })
  @ApiNotFoundResponse({ description: 'ไม่มีสมาชิกนี้' })
  updateStatus(
    @CurrentUser() admin: AuthUser,
    @Param(
      'id',
      new ParseUUIDPipe({
        exceptionFactory: () => new NotFoundException('Member not found'),
      }),
    )
    id: string,
    @Body() dto: UpdateMemberStatusDto,
  ): Promise<MemberDto> {
    return this.members.updateStatus(admin.id, id, dto.status);
  }
}
