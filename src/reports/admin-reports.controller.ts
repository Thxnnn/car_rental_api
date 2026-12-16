import { Controller, Get, Query } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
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
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@Can(AdminPolicy, 'access')
@Controller('admin/reports')
export class AdminReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('summary')
  @ApiOkResponse({ type: ReportSummaryDto })
  @ApiBadRequestResponse()
  summary(@Query() query: ReportSummaryQueryDto): Promise<ReportSummaryDto> {
    return this.reports.summary(query);
  }
}
