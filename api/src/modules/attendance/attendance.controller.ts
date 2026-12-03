import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { AttendanceService } from './attendance.service.js';
import type { ClassAttendanceDto, SaveAttendanceDto } from './attendance.dto.js';

export class AttendanceController extends BaseController {
  constructor(private readonly attendance: AttendanceService) {
    super();
  }

  save = async (req: Request, res: Response) => {
    const { params, body } = this.dto<SaveAttendanceDto>(req);
    this.ok(res, { items: await this.attendance.save(this.user(req), params.id, body.records) });
  };

  forClass = async (req: Request, res: Response) => {
    this.ok(res, await this.attendance.forClass(this.dto<ClassAttendanceDto>(req).params.id));
  };
}
