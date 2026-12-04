import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { LogbookService } from './logbook.service.js';
import type {
  ListLogbooksDto,
  LogbookIdDto,
  RequestChangesDto,
  StudentClassLogbooksDto,
  TutorLogbookListDto,
  TutorLogbookRequestDto,
  UpsertEntryDto,
} from './logbook.dto.js';

export class LogbookController extends BaseController {
  constructor(private readonly logbooks: LogbookService) {
    super();
  }

  tutorMonth = async (req: Request, res: Response) => {
    const { params } = this.dto<TutorLogbookRequestDto>(req);
    this.ok(res, await this.logbooks.tutorMonth(this.user(req), params.classId, params.month));
  };

  tutorList = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.tutorList(this.user(req), this.dto<TutorLogbookListDto>(req).query));
  };

  upsertEntry = async (req: Request, res: Response) => {
    const { params, body } = this.dto<UpsertEntryDto>(req);
    this.ok(res, await this.logbooks.upsertEntry(this.user(req), params.id, body));
  };

  submit = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.submit(this.user(req), this.dto<LogbookIdDto>(req).params.id));
  };

  list = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.list(this.dto<ListLogbooksDto>(req).query));
  };

  detail = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.detail(this.dto<LogbookIdDto>(req).params.id));
  };

  preview = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.preview(this.dto<LogbookIdDto>(req).params.id));
  };

  approve = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.approve(this.user(req), this.dto<LogbookIdDto>(req).params.id));
  };

  requestChanges = async (req: Request, res: Response) => {
    const { params, body } = this.dto<RequestChangesDto>(req);
    this.ok(res, await this.logbooks.requestChanges(this.user(req), params.id, body.note, body.entryNotes));
  };

  studentList = async (req: Request, res: Response) => {
    this.ok(
      res,
      await this.logbooks.studentList(this.user(req), this.dto<StudentClassLogbooksDto>(req).params.classId),
    );
  };

  studentDetail = async (req: Request, res: Response) => {
    this.ok(res, await this.logbooks.studentDetail(this.user(req), this.dto<LogbookIdDto>(req).params.id));
  };
}
