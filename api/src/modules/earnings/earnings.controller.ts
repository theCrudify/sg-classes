import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { EarningsService } from './earnings.service.js';
import type { MonthQueryDto, StatementLinesDto, TutorEarningsDto } from './earnings.dto.js';

export class EarningsController extends BaseController {
  constructor(private readonly earnings: EarningsService) {
    super();
  }

  statement = async (req: Request, res: Response) => {
    this.ok(res, await this.earnings.statement(this.user(req), this.dto<MonthQueryDto>(req).query.month));
  };

  lines = async (req: Request, res: Response) => {
    this.ok(res, await this.earnings.lines(this.user(req), this.dto<StatementLinesDto>(req).query));
  };

  byTutor = async (req: Request, res: Response) => {
    this.ok(res, await this.earnings.byTutor(this.dto<TutorEarningsDto>(req).query));
  };
}
