import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { PayoutService } from './payout.service.js';
import type {
  GeneratePayoutsDto,
  ListPayoutsDto,
  ListTutorPayoutsDto,
  MarkPayoutPaidDto,
  PayoutIdDto,
} from './payout.dto.js';

export class PayoutController extends BaseController {
  constructor(private readonly payouts: PayoutService) {
    super();
  }

  adminList = async (req: Request, res: Response) => {
    this.ok(res, await this.payouts.search(this.dto<ListPayoutsDto>(req).query));
  };

  tutorList = async (req: Request, res: Response) => {
    this.ok(res, await this.payouts.search(this.dto<ListTutorPayoutsDto>(req).query, this.user(req).id));
  };

  generate = async (req: Request, res: Response) => {
    this.created(res, {
      items: await this.payouts.generate(this.user(req), this.dto<GeneratePayoutsDto>(req).body.month),
    });
  };

  markPaid = async (req: Request, res: Response) => {
    const { params, body } = this.dto<MarkPayoutPaidDto>(req);
    this.ok(res, await this.payouts.markPaid(this.user(req), params.id, body.reference));
  };

  slip = async (req: Request, res: Response) => {
    const { filename, pdf } = await this.payouts.slip(this.user(req), this.dto<PayoutIdDto>(req).params.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(200).end(pdf);
  };
}
