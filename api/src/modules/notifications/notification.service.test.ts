import { describe, expect, it } from 'vitest';
import { FakeUnitOfWork } from '../../core/db/UnitOfWork.js';
import { FixedClock } from '../../lib/clock.js';
import { fakeSettings } from '../../../tests/fakes/settings.js';
import type { INotificationChannel } from './channels.js';
import type { INotificationRepository, NewNotification, PendingRow } from './notification.repository.js';
import { NotificationService } from './notification.service.js';

const channel = (
  code: 'in_app' | 'email' | 'whatsapp',
  enabled: boolean,
  fail = false,
): INotificationChannel => ({
  code,
  enabled,
  send: async () => {
    if (fail) throw new Error('provider down');
  },
});

function setup(attempts = 0) {
  const inserted: NewNotification[] = [];
  const updates: unknown[][] = [];
  const row: PendingRow = {
    id: 'n1',
    kind: 'invoice_issued',
    channel: 'whatsapp',
    payload: { number: 'INV-1' },
    attempts,
    email: 'a',
    phone: '+62812',
    full_name: 'Citra',
    preferred_locale: 'id',
  };
  const repo = {
    channelsFor: async () => ['in_app', 'email', 'whatsapp'],
    insertMany: async (rows: NewNotification[]) => (inserted.push(...rows), rows.length),
    pending: async () => [row],
    markSent: async (...a: unknown[]) => void updates.push(['sent', ...a]),
    markAttempt: async (...a: unknown[]) => void updates.push(['attempt', ...a]),
  } as unknown as INotificationRepository;
  const clock = new FixedClock(new Date('2026-12-03T00:00Z'));
  const service = new NotificationService(
    new FakeUnitOfWork({ notifications: repo }),
    fakeSettings({ feature_notifications: true, notification_max_attempts: 5 }, clock),
    clock,
    [channel('in_app', true), channel('email', false), channel('whatsapp', true, true)],
  );
  return { service, repo, inserted, updates };
}

describe('NotificationService', () => {
  it('scenario 38: queues in-app and WhatsApp; email is skipped because it has no key', async () => {
    const t = setup();
    await t.service.queue(t.repo, 'invoice_issued', ['citra'], { number: 'INV-1' });
    expect(t.inserted.map((r) => r.channel)).toEqual(['in_app', 'whatsapp']);
  });

  it('scenario 38: a failing provider is retried with backoff, then marked failed at the limit', async () => {
    const early = setup(0);
    await early.service.dispatch();
    expect(early.updates[0]).toEqual([
      'attempt',
      'n1',
      1,
      'provider down',
      new Date('2026-12-03T00:02:00Z'),
      false,
    ]);
    const last = setup(4);
    expect((await last.service.dispatch()).failed).toBe(1);
    expect(last.updates[0]?.[5]).toBe(true);
  });
});
