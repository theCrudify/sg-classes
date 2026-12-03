import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { AuthService } from './auth.service.js';
import type { UpdateMeDto } from './auth.dto.js';
import { toMeDto } from './auth.mapper.js';

export class AuthController extends BaseController {
  constructor(private readonly auth: AuthService) {
    super();
  }

  me = async (req: Request, res: Response) => {
    this.ok(res, toMeDto(this.user(req)));
  };

  updateMe = async (req: Request, res: Response) => {
    const { body } = this.dto<UpdateMeDto>(req);
    this.ok(res, toMeDto(await this.auth.updateLocale(this.user(req), body.preferredLocale)));
  };
}
