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
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@Can(AdminPolicy, 'access')
@Controller('admin/members')
export class AdminMembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @ApiOkResponse({ type: MemberListResponseDto })
  findAll(@Query() query: ListMembersQueryDto): Promise<MemberListResponseDto> {
    return this.members.findAll(query);
  }

  // id ที่ไม่ใช่ uuid ตอบ 404 แบบเดียวกับหาไม่เจอ
  @Get(':id')
  @ApiOkResponse({ type: MemberDetailDto })
  @ApiNotFoundResponse()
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
  @ApiCreatedResponse({ type: MemberDto })
  @ApiBadRequestResponse()
  @ApiConflictResponse()
  createAdmin(@Body() dto: CreateAdminDto): Promise<MemberDto> {
    return this.members.createAdmin(dto);
  }

  @Patch(':id/status')
  @ApiOkResponse({ type: MemberDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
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
