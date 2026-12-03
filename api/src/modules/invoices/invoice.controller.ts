import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { InvoiceService } from './invoice.service.js';
import type {
  ClaimDto,
  ListAdminInvoicesDto,
  ListStudentInvoicesDto,
  MarkPaidDto,
  ReasonDto,
} from './invoice.dto.js';

export class InvoiceController extends BaseController {
  constructor(private readonly invoices: InvoiceService) {
    super();
  }

  studentList = async (req: Request, res: Response) => {
    this.ok(
      res,
      await this.invoices.listForStudent(this.user(req), this.dto<ListStudentInvoicesDto>(req).query),
    );
  };

  credit = async (req: Request, res: Response) => {
    this.ok(res, { balance: await this.invoices.creditBalance(this.user(req)) });
  };

  claim = async (req: Request, res: Response) => {
    const { params, body } = this.dto<ClaimDto>(req);
    this.ok(res, await this.invoices.claim(this.user(req), params.id, body.reference));
  };

  adminList = async (req: Request, res: Response) => {
    this.ok(res, await this.invoices.listForAdmin(this.dto<ListAdminInvoicesDto>(req).query));
  };

  markPaid = async (req: Request, res: Response) => {
    const { params, body } = this.dto<MarkPaidDto>(req);
    this.ok(res, await this.invoices.markPaid(this.user(req), params.id, body.method, body.reference));
  };

  revert = async (req: Request, res: Response) => {
    const { params, body } = this.dto<ReasonDto>(req);
    this.ok(res, await this.invoices.revertPayment(this.user(req), params.id, body.reason));
  };

  void = async (req: Request, res: Response) => {
    const { params, body } = this.dto<ReasonDto>(req);
    this.ok(res, await this.invoices.void(this.user(req), params.id, body.reason));
  };
}
