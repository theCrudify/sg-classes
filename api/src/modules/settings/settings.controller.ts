import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { SettingsService } from './settings.service.js';
import type { ListSettingsDto, UpdateSettingDto } from './settings.dto.js';

export class SettingsController extends BaseController {
  constructor(private readonly settings: SettingsService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, await this.settings.list(this.dto<ListSettingsDto>(req).query));
  };

  update = async (req: Request, res: Response) => {
    const { body } = this.dto<UpdateSettingDto>(req);
    this.ok(res, await this.settings.update(this.user(req), body.key, body.value));
  };
}
