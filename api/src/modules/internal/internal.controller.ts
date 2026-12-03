import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { InternalService } from './internal.service.js';

export class InternalController extends BaseController {
  constructor(private readonly internal: InternalService) {
    super();
  }

  settle = async (_req: Request, res: Response) => {
    this.ok(res, await this.internal.settle());
  };
}
