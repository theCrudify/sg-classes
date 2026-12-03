import {
  NOTIFICATION_KIND,
  type NotificationChannel,
  type NotificationKind,
} from '../../core/codes.generated.js';
import type { IUnitOfWork } from '../../core/db/UnitOfWork.js';
import { NotFoundError } from '../../core/errors/AppError.js';
import type { AuthUser } from '../../core/http/AuthUser.js';
import { decodeCursor, toPage, type Page } from '../../core/http/pagination.js';
import type { Clock } from '../../lib/clock.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { INotificationChannel } from './channels.js';
import type { INotificationRepository } from './notification.repository.js';
import type { InboxItemDto } from './notification.dto.js';
import { toInboxItem } from './notification.mapper.js';
import { render } from './templates.js';
import { rp, wib } from './format.js';

type Payload = Record<string, string | number>;
export interface NotificationRepos {
  notifications: INotificationRepository;
}

/**
 * The outbox (I1). queue() runs inside the caller's transaction, so a notification exists only
 * if the change committed; dispatch() sends after commit and retries up to the setting.
 */
export class NotificationService {
  private readonly channels: Map<NotificationChannel, INotificationChannel>;

  constructor(
    private readonly uow: IUnitOfWork<NotificationRepos>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    channels: INotificationChannel[],
  ) {
    this.channels = new Map(channels.map((c) => [c.code, c]));
  }

  /** One row per enabled channel per recipient, in the caller's transaction. */
  async queue(
    repo: INotificationRepository | undefined,
    kind: NotificationKind,
    recipients: string[],
    payload: Payload,
    opts: { dedupeKey?: string } = {},
  ): Promise<void> {
    if (!repo || recipients.length === 0 || !(await this.settings.flag('feature_notifications'))) return;
    const channels = (await repo.channelsFor(kind)).filter((c) => this.channels.get(c)?.enabled);
    await repo.insertMany(
      recipients.flatMap((recipientId) =>
        channels.map((channel) => ({
          recipientId,
          kind,
          channel,
          payload,
          dedupeKey: opts.dedupeKey ? `${opts.dedupeKey}:${recipientId}` : undefined,
        })),
      ),
    );
  }

  /** After commit: send what is due. Failures back off 2^attempts minutes, then fail at the limit. */
  async dispatch(): Promise<{ sent: number; failed: number; retried: number }> {
    const now = this.clock.now();
    const max = await this.settings.int('notification_max_attempts');
    const rows = await this.uow.read(({ notifications }) => notifications.pending(now, max, 100));
    const result = { sent: 0, failed: 0, retried: 0 };
    for (const row of rows) {
      const channel = this.channels.get(row.channel);
      const { subject, text } = render(row.kind, row.payload, row.preferred_locale);
      try {
        if (!channel?.enabled) throw new Error(`${row.channel} is disabled`);
        await channel.send({ email: row.email, phone: row.phone, name: row.full_name, subject, text });
        await this.uow.read(({ notifications }) => notifications.markSent(row.id, this.clock.now()));
        result.sent++;
      } catch (e) {
        const attempts = row.attempts + 1;
        const final = attempts >= max;
        const retryAt = new Date(now.getTime() + 2 ** attempts * 60_000);
        await this.uow.read(({ notifications }) =>
          notifications.markAttempt(row.id, attempts, String((e as Error).message), retryAt, final),
        );
        if (final) result.failed++;
        else result.retried++;
      }
    }
    return result;
  }

  /** Fire-and-forget delivery after a commit; the scheduled run retries anything left. */
  flush(): void {
    void this.dispatch().catch(() => undefined);
  }

  /** Time-based reminders, queued once per subject on the scheduled run. */
  async queueReminders(): Promise<number> {
    if (!(await this.settings.flag('feature_notifications'))) return 0;
    const now = this.clock.now();
    const [dueHours, lessonHours] = await Promise.all([
      this.settings.int('reminder_invoice_due_hours'),
      this.settings.int('reminder_lesson_hours'),
    ]);
    return this.uow.run(async ({ notifications }) => {
      let n = 0;
      for (const i of await notifications.dueInvoices(now, dueHours)) {
        await this.queue(
          notifications,
          NOTIFICATION_KIND.invoice_due,
          [i.student_id],
          { number: i.number, className: i.class_name, amount: rp(i.amount), dueAt: wib(i.due_at) },
          { dedupeKey: `invoice_due:${i.id}` },
        );
        n++;
      }
      for (const l of await notifications.lessonsSoon(now, lessonHours)) {
        await this.queue(
          notifications,
          NOTIFICATION_KIND.lesson_tomorrow,
          [l.student_id],
          { className: l.class_name, when: wib(l.starts_at) },
          { dedupeKey: `lesson:${l.lesson_id}` },
        );
        n++;
      }
      return n;
    });
  }

  /** Invoice summaries → invoice_issued (and low_balance for automatic top-ups). */
  async invoiceIssued(
    repo: INotificationRepository | undefined,
    invoiceIds: string[],
    alsoLowBalance = false,
  ): Promise<void> {
    if (!repo) return;
    for (const i of await repo.invoiceSummaries(invoiceIds)) {
      const payload = {
        number: i.number,
        className: i.class_name,
        amount: rp(i.amount),
        dueAt: wib(i.due_at),
      };
      await this.queue(repo, NOTIFICATION_KIND.invoice_issued, [i.student_id], payload);
      if (alsoLowBalance)
        await this.queue(repo, NOTIFICATION_KIND.low_balance, [i.student_id], {
          className: i.class_name,
          hours: '< 3',
        });
    }
  }

  inbox(
    user: AuthUser,
    q: { limit: number; cursor?: string },
  ): Promise<Page<InboxItemDto> & { unread: number }> {
    return this.uow.read(async ({ notifications }) => {
      const [rows, unread] = await Promise.all([
        notifications.inbox(user.id, decodeCursor(q.cursor), q.limit + 1),
        notifications.unread(user.id),
      ]);
      return { ...toPage(rows, q.limit, toInboxItem), unread };
    });
  }

  async markRead(user: AuthUser, id: string): Promise<void> {
    const ok = await this.uow.read(({ notifications }) =>
      notifications.markRead(id, user.id, this.clock.now()),
    );
    if (!ok) throw new NotFoundError('Notification not found.');
  }
}
