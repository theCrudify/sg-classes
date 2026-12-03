import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { EnrollmentService } from './enrollment.service.js';
import type { EnrollDto, StudentClassRequestDto, TopUpDto } from './enrollment.dto.js';

export class EnrollmentController extends BaseController {
  constructor(private readonly enrollments: EnrollmentService) {
    super();
  }

  enroll = async (req: Request, res: Response) => {
    const { body } = this.dto<EnrollDto>(req);
    this.created(res, await this.enrollments.enroll(this.user(req), body.classId, body.packageId));
  };

  topUp = async (req: Request, res: Response) => {
    const { params, body } = this.dto<TopUpDto>(req);
    this.created(res, await this.enrollments.topUp(this.user(req), params.id, body.packageId));
  };

  myClasses = async (req: Request, res: Response) => {
    this.ok(res, { items: await this.enrollments.myClasses(this.user(req)) });
  };

  myClass = async (req: Request, res: Response) => {
    this.ok(
      res,
      await this.enrollments.myClass(this.user(req), this.dto<StudentClassRequestDto>(req).params.classId),
    );
  };
}
