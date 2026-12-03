import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { ClassService } from './class.service.js';
import type { CreateClassDto, GetClassDto, ListClassesDto, UpdateClassDto } from './class.dto.js';

export class ClassController extends BaseController {
  constructor(private readonly classes: ClassService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.list(this.dto<ListClassesDto>(req).query));
  };

  catalog = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.catalog(this.dto<ListClassesDto>(req).query));
  };

  get = async (req: Request, res: Response) => {
    this.ok(res, await this.classes.get(this.dto<GetClassDto>(req).params.id));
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

  tutors = async (_req: Request, res: Response) => {
    this.ok(res, { items: await this.classes.tutors() });
  };
}
