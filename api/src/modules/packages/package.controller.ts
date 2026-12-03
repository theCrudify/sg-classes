import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { PackageService } from './package.service.js';
import type { ClassPackagesDto, UpsertPackageDto } from './package.dto.js';

export class PackageController extends BaseController {
  constructor(private readonly packages: PackageService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, { items: await this.packages.list(this.dto<ClassPackagesDto>(req).params.id) });
  };

  upsert = async (req: Request, res: Response) => {
    const { params, body } = this.dto<UpsertPackageDto>(req);
    this.created(res, {
      items: await this.packages.upsert(this.user(req), params.id, body.hours, body.isActive),
    });
  };
}
