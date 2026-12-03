import type { Tx } from '../../core/db/Database.js';
import {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_STATUS,
  type NotificationChannel,
  type NotificationKind,
} from '../../core/codes.generated.js';
import { afterCursor, type Cursor, NEWEST_FIRST } from '../../core/http/pagination.js';

export interface NewNotification {
  recipientId: string;
  kind: NotificationKind;
  channel: NotificationChannel;
  payload: Record<string, string | number>;
  dedupeKey?: string;
  sendAfter?: Date;
}

export interface PendingRow {
  id: string;
  kind: NotificationKind;
  channel: NotificationChannel;
  payload: Record<string, string | number>;
  attempts: number;
  email: string;
  phone: string | null;
  full_name: string;
  preferred_locale: string | null;
}

export interface InboxRow {
  id: string;
  kind: NotificationKind;
  payload: Record<string, string | number>;
  read_at: Date | null;
  created_at: Date;
}

export interface INotificationRepository {
  /** Default channels of a kind that are switched on in the reference table. */
  channelsFor(kind: NotificationKind): Promise<NotificationChannel[]>;
  insertMany(rows: NewNotification[]): Promise<number>;
  pending(now: Date, maxAttempts: number, take: number): Promise<PendingRow[]>;
  markSent(id: string, at: Date): Promise<void>;
  markAttempt(id: string, attempts: number, error: string, retryAt: Date, final: boolean): Promise<void>;
  inbox(recipientId: string, cursor: Cursor | undefined, take: number): Promise<InboxRow[]>;
  unread(recipientId: string): Promise<number>;
  markRead(id: string, recipientId: string, at: Date): Promise<boolean>;
  /** Students who may read a class now (grants_access), for class-wide events. */
  classStudents(classId: string): Promise<string[]>;
  dueInvoices(
    now: Date,
    withinHours: number,
  ): Promise<
    { id: string; student_id: string; number: string; amount: bigint; due_at: Date; class_name: string }[]
  >;
  lessonsSoon(
    now: Date,
    withinHours: number,
  ): Promise<{ lesson_id: string; student_id: string; class_name: string; starts_at: Date; ends_at: Date }[]>;
  invoiceSummaries(
    ids: string[],
  ): Promise<
    { id: string; student_id: string; number: string; amount: bigint; due_at: Date; class_name: string }[]
  >;
}

export class NotificationRepository implements INotificationRepository {
  constructor(private readonly db: Tx) {}

  async channelsFor(kind: NotificationKind): Promise<NotificationChannel[]> {
    const row = await this.db.notification_kinds.findUnique({
      where: { code: kind },
      select: { default_channels: true },
    });
    if (!row) return [];
    const on = await this.db.notification_channels.findMany({
      where: { code: { in: row.default_channels }, is_enabled: true },
      select: { code: true },
    });
    return on.map((c) => c.code as NotificationChannel);
  }

  async insertMany(rows: NewNotification[]): Promise<number> {
    if (rows.length === 0) return 0;
    const { count } = await this.db.notifications.createMany({
      data: rows.map((r) => ({
        recipient_id: r.recipientId,
        kind: r.kind,
        channel: r.channel,
        payload: r.payload,
        dedupe_key: r.dedupeKey ?? null,
        send_after: r.sendAfter ?? new Date(),
      })),
      skipDuplicates: true,
    });
    return count;
  }

  pending(now: Date, maxAttempts: number, take: number): Promise<PendingRow[]> {
    return this.db.$queryRaw<PendingRow[]>`
      select n.id, n.kind, n.channel, n.payload, n.attempts, p.email, p.phone, p.full_name, p.preferred_locale
      from app.notifications n join app.profiles p on p.id = n.recipient_id
      where n.status = ${NOTIFICATION_STATUS.pending} and n.send_after <= ${now} and n.attempts < ${maxAttempts}
      order by n.send_after
      limit ${take}`;
  }

  async markSent(id: string, at: Date) {
    await this.db.notifications.update({
      where: { id },
      data: { status: NOTIFICATION_STATUS.sent, sent_at: at, error: null },
    });
  }

  async markAttempt(id: string, attempts: number, error: string, retryAt: Date, final: boolean) {
    await this.db.notifications.update({
      where: { id },
      data: {
        attempts,
        error: error.slice(0, 500),
        send_after: retryAt,
        status: final ? NOTIFICATION_STATUS.failed : NOTIFICATION_STATUS.pending,
      },
    });
  }

  async inbox(recipientId: string, cursor: Cursor | undefined, take: number): Promise<InboxRow[]> {
    const rows = await this.db.notifications.findMany({
      where: { recipient_id: recipientId, channel: NOTIFICATION_CHANNEL.in_app, ...afterCursor(cursor) },
      orderBy: NEWEST_FIRST,
      take,
      select: { id: true, kind: true, payload: true, read_at: true, created_at: true },
    });
    return rows as InboxRow[];
  }

  unread(recipientId: string) {
    return this.db.notifications.count({
      where: { recipient_id: recipientId, channel: NOTIFICATION_CHANNEL.in_app, read_at: null },
    });
  }

  async markRead(id: string, recipientId: string, at: Date) {
    const { count } = await this.db.notifications.updateMany({
      where: { id, recipient_id: recipientId, read_at: null },
      data: { read_at: at },
    });
    return count > 0;
  }

  async classStudents(classId: string): Promise<string[]> {
    const rows = await this.db.$queryRaw<{ student_id: string }[]>`
      select distinct e.student_id from app.enrollments e join app.enrollment_statuses s on s.code = e.status
      where e.class_id = ${classId}::uuid and s.grants_access`;
    return rows.map((r) => r.student_id);
  }

  dueInvoices(now: Date, withinHours: number) {
    return this.db.$queryRaw<
      { id: string; student_id: string; number: string; amount: bigint; due_at: Date; class_name: string }[]
    >`
      select i.id, i.student_id, i.number, i.amount, i.due_at, c.name as class_name
      from app.invoices i join app.classes c on c.id = i.class_id
      where i.is_open and i.due_at > ${now} and i.due_at <= ${now}::timestamptz + make_interval(hours => ${withinHours})`;
  }

  lessonsSoon(now: Date, withinHours: number) {
    return this.db.$queryRaw<
      { lesson_id: string; student_id: string; class_name: string; starts_at: Date; ends_at: Date }[]
    >`
      select l.id as lesson_id, e.student_id, c.name as class_name, l.starts_at, l.ends_at
      from app.lessons l
      join app.classes c on c.id = l.class_id
      join app.enrollments e on e.class_id = l.class_id
      join app.enrollment_statuses s on s.code = e.status and s.debits_hours
      where l.is_active and l.starts_at > ${now} and l.starts_at <= ${now}::timestamptz + make_interval(hours => ${withinHours})`;
  }

  invoiceSummaries(ids: string[]) {
    if (ids.length === 0) return Promise.resolve([]);
    return this.db.$queryRaw<
      { id: string; student_id: string; number: string; amount: bigint; due_at: Date; class_name: string }[]
    >`
      select i.id, i.student_id, i.number, i.amount, i.due_at, c.name as class_name
      from app.invoices i join app.classes c on c.id = i.class_id
      where i.id = any(${ids}::uuid[])`;
  }
}
