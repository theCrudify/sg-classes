import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { AuditService } from './audit.service.js';
import type { ListAuditDto } from './audit.dto.js';

export class AuditController extends BaseController {
  constructor(private readonly audit: AuditService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, await this.audit.list(this.dto<ListAuditDto>(req).query));
  };
}
