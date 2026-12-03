import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { LessonService, IBalanceRestorer } from './lesson.service.js';
import type {
  AdminLessonChangeDto,
  LessonReasonDto,
  ListAdminLessonsDto,
  ListTutorLessonsDto,
  RescheduleDto,
  ScheduleLessonDto,
} from './lesson.dto.js';

export class LessonController extends BaseController {
  constructor(
    private readonly lessons: LessonService,
    private readonly restorer: IBalanceRestorer,
  ) {
    super();
  }

  tutorList = async (req: Request, res: Response) => {
    this.ok(res, await this.lessons.listForTutor(this.user(req), this.dto<ListTutorLessonsDto>(req).query));
  };

  adminList = async (req: Request, res: Response) => {
    this.ok(res, await this.lessons.listForAdmin(this.dto<ListAdminLessonsDto>(req).query));
  };

  schedule = async (req: Request, res: Response) => {
    const { params, body } = this.dto<ScheduleLessonDto>(req);
    this.created(
      res,
      await this.lessons.schedule(this.user(req), params.classId, body.startsAt, body.endsAt),
    );
  };

  reschedule = async (req: Request, res: Response) => {
    const { params, body } = this.dto<RescheduleDto>(req);
    this.ok(res, await this.lessons.change(this.user(req), params.id, body));
  };

  adminChange = async (req: Request, res: Response) => {
    const { params, body } = this.dto<AdminLessonChangeDto>(req);
    this.ok(res, await this.lessons.change(this.user(req), params.id, body));
  };

  cancel = async (req: Request, res: Response) => {
    const { params, body } = this.dto<LessonReasonDto>(req);
    this.ok(res, await this.lessons.cancel(this.user(req), params.id, body.reason));
  };

  void = async (req: Request, res: Response) => {
    const { params, body } = this.dto<LessonReasonDto>(req);
    this.ok(res, await this.lessons.void(this.user(req), params.id, body.reason, this.restorer));
  };
}
