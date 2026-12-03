import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { UserService } from './user.service.js';
import type { ChangePasswordDto, CreateUserDto, ListUsersDto, UpdateUserDto } from './user.dto.js';

export class UserController extends BaseController {
  constructor(private readonly users: UserService) {
    super();
  }

  list = async (req: Request, res: Response) => {
    this.ok(res, await this.users.list(this.dto<ListUsersDto>(req).query));
  };

  create = async (req: Request, res: Response) => {
    this.created(res, await this.users.create(this.user(req), this.dto<CreateUserDto>(req).body));
  };

  update = async (req: Request, res: Response) => {
    const { params, body } = this.dto<UpdateUserDto>(req);
    this.ok(res, await this.users.setActive(this.user(req), params.id, body.isActive));
  };

  changePassword = async (req: Request, res: Response) => {
    await this.users.changePassword(this.user(req), this.dto<ChangePasswordDto>(req).body.password);
    this.ok(res, { ok: true });
  };
}
