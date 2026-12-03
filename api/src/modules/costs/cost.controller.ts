import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { CostService } from './cost.service.js';
import type { CostIdDto, CreateCostDto, ListCostsDto } from './cost.dto.js';

export class CostController extends BaseController {
  constructor(private readonly costs: CostService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, { items: await this.costs.list(this.dto<ListCostsDto>(req).query.month) });
  };

  create = async (req: Request, res: Response) => {
    this.created(res, await this.costs.create(this.user(req), this.dto<CreateCostDto>(req).body));
  };

  remove = async (req: Request, res: Response) => {
    await this.costs.remove(this.user(req), this.dto<CostIdDto>(req).params.id);
    res.status(204).end();
  };
}
