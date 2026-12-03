import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { SettingsService } from './settings.service.js';
import type { UpdateSettingDto } from './settings.dto.js';

export class SettingsController extends BaseController {
  constructor(private readonly settings: SettingsService) {
    super();
  }

  list = async (_req: Request, res: Response) => {
    this.ok(res, { items: await this.settings.list() });
  };

  update = async (req: Request, res: Response) => {
    const { body } = this.dto<UpdateSettingDto>(req);
    this.ok(res, await this.settings.update(this.user(req), body.key, body.value));
  };
}
