import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { MetaService } from './meta.service.js';

export class MetaController extends BaseController {
  constructor(private readonly meta: MetaService) {
    super();
  }

  features = async (_req: Request, res: Response) => {
    this.ok(res, await this.meta.features());
  };

  codes = async (_req: Request, res: Response) => {
    this.ok(res, await this.meta.codes());
  };
}
