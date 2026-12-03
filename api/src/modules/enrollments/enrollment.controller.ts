import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { EnrollmentService } from './enrollment.service.js';
import type { EnrollDto } from './enrollment.dto.js';

export class EnrollmentController extends BaseController {
  constructor(private readonly enrollments: EnrollmentService) {
    super();
  }

  enroll = async (req: Request, res: Response) => {
    const { body } = this.dto<EnrollDto>(req);
    this.created(res, await this.enrollments.enroll(this.user(req), body.classId));
  };
}
