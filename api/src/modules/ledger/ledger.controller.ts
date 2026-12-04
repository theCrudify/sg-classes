import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { LedgerService } from './ledger.service.js';
import type {
  AdjustmentDto,
  ClassLedgerDto,
  ListStudentsDto,
  StudentIdDto,
  StudentLedgerDto,
} from './ledger.dto.js';

export class LedgerController extends BaseController {
  constructor(private readonly ledger: LedgerService) {
    super();
  }

  students = async (req: Request, res: Response) => {
    this.ok(res, await this.ledger.students(this.dto<ListStudentsDto>(req).query));
  };

  student = async (req: Request, res: Response) => {
    this.ok(res, await this.ledger.student(this.dto<StudentIdDto>(req).params.id));
  };

  studentLedger = async (req: Request, res: Response) => {
    const { params, query } = this.dto<StudentLedgerDto>(req);
    this.ok(res, await this.ledger.studentLedger(params.id, query));
  };

  adjust = async (req: Request, res: Response) => {
    const { params, body } = this.dto<AdjustmentDto>(req);
    this.created(res, {
      items: await this.ledger.adjust(this.user(req), params.id, body.minutes, body.reason),
    });
  };

  classLedger = async (req: Request, res: Response) => {
    const { params, query } = this.dto<ClassLedgerDto>(req);
    this.ok(res, await this.ledger.classLedger(this.user(req), params.classId, query));
  };
}
