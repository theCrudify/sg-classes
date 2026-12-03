import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController.js';
import type { NotificationService } from './notification.service.js';
import type { InboxRequestDto, ReadRequestDto } from './notification.dto.js';

export class NotificationController extends BaseController {
  constructor(private readonly notifications: NotificationService) {
    super();
  }

  inbox = async (req: Request, res: Response) => {
    this.ok(res, await this.notifications.inbox(this.user(req), this.dto<InboxRequestDto>(req).query));
  };

  read = async (req: Request, res: Response) => {
    await this.notifications.markRead(this.user(req), this.dto<ReadRequestDto>(req).params.id);
    this.ok(res, { ok: true });
  };
}
