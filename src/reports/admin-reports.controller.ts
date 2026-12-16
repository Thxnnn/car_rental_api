import { Controller, Get, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdminPolicy } from '../auth/admin.policy.js';
import {
  ReportSummaryDto,
  ReportSummaryQueryDto,
} from './dto/report-summary.dto.js';
import { ReportsService } from './reports.service.js';

// แอดมินเท่านั้น: ไม่ login → 401 · login แล้วแต่ไม่ใช่ admin → 403
@ApiTags('Admin: reports')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'ไม่ได้ส่ง token หรือ token หมดอายุ' })
@ApiForbiddenResponse({ description: 'ไม่ใช่แอดมิน' })
@Can(AdminPolicy, 'access')
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('summary')
  @ApiOperation({
    summary:
      'สรุปการจองตามวันรับรถ · ไม่ส่ง from/to = ทั้งหมด · กรองได้ด้วย from–to (เวลาไทย นับรวมทั้งสองวัน ส่งฝั่งเดียวก็ได้) · รายได้นับเฉพาะ approved',
  })
  @ApiOkResponse({ type: ReportSummaryDto })
  @ApiBadRequestResponse({ description: 'from / to ไม่ใช่ YYYY-MM-DD หรือ from อยู่หลัง to' })
  summary(@Query() query: ReportSummaryQueryDto): Promise<ReportSummaryDto> {
    return this.reports.summary(query);
  }
}
