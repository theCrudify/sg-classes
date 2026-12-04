import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { ReportService } from './report.service.js';
import type { ProfitabilityListDto } from './report.dto.js';

export class ReportController extends BaseController {
  constructor(private readonly reports: ReportService) {
    super();
  }

  dashboard = async (_req: Request, res: Response) => {
    this.ok(res, await this.reports.dashboard());
  };

  forecast = async (_req: Request, res: Response) => {
    this.ok(res, await this.reports.forecast());
  };

  trends = async (_req: Request, res: Response) => {
    this.ok(res, await this.reports.trends());
  };

  profitability = async (req: Request, res: Response) => {
    this.ok(res, await this.reports.profitability(this.dto<ProfitabilityListDto>(req).query));
  };
}
