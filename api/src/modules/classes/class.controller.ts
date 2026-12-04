import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { ClassService } from './class.service.js';
import type {
  CreateClassDto,
  GetClassDto,
  AdminClassListDto,
  ClassStudentsRequestDto,
  ListClassesDto,
  TutorClassRequestDto,
  UpdateClassDto,
} from './class.dto.js';

export class ClassController extends BaseController {
  constructor(private readonly classes: ClassService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.list(this.dto<AdminClassListDto>(req).query));
  };

  catalog = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.catalog(this.dto<ListClassesDto>(req).query));
  };

  get = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.get(this.dto<GetClassDto>(req).params.id));
  };

  students = async (req: Request, res: Response) => {
    const { params, query } = this.dto<ClassStudentsRequestDto>(req);
    this.ok(res, await this.classes.students(params.id, query));
  };

  create = async (req: Request, res: Response) => {
    this.created(res, await this.classes.create(this.user(req), this.dto<CreateClassDto>(req).body));
  };

  previewChange = async (req: Request, res: Response) => {
    const { params, body } = this.dto<UpdateClassDto>(req);
    this.ok(res, await this.classes.previewChange(params.id, body));
  };

  update = async (req: Request, res: Response) => {
    const { params, body } = this.dto<UpdateClassDto>(req);
    this.ok(res, await this.classes.update(this.user(req), params.id, body));
  };

  tutorClasses = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.tutorClasses(this.user(req), this.dto<ListClassesDto>(req).query));
  };

  tutorClass = async (req: Request, res: Response) => {
    this.ok(
      res,
      await this.classes.tutorClass(this.user(req), this.dto<TutorClassRequestDto>(req).params.classId),
    );
  };

  tutors = async (_req: Request, res: Response) => {
    this.ok(res, { items: await this.classes.tutors() });
  };
}
