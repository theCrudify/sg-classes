import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { RefundService } from './refund.service.js';
import type {
  CreateRefundDto,
  ListAdminRefundsDto,
  ListRefundsDto,
  MarkRefundPaidDto,
} from './refund.dto.js';

export class RefundController extends BaseController {
  constructor(private readonly refunds: RefundService) {
    super();
  }

  adminList = async (req: Request, res: Response) => {
    this.ok(res, await this.refunds.adminList(this.dto<ListAdminRefundsDto>(req).query));
  };

  studentList = async (req: Request, res: Response) => {
    this.ok(res, await this.refunds.list(this.dto<ListRefundsDto>(req).query, this.user(req).id));
  };

  create = async (req: Request, res: Response) => {
    const { params, body } = this.dto<CreateRefundDto>(req);
    this.created(
      res,
      await this.refunds.refund(this.user(req), params.id, body.minutes, body.reason, body.asCredit),
    );
  };

  markPaid = async (req: Request, res: Response) => {
    const { params, body } = this.dto<MarkRefundPaidDto>(req);
    this.ok(res, await this.refunds.markPaid(this.user(req), params.id, body.reference));
  };
}
