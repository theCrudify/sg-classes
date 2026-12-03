import { getLocale, getTranslations } from 'next-intl/server';
import { getFeatures } from '@/features/meta/meta.service';
import { notificationService } from '@/features/notifications/notifications.service';
import { formatDateTime } from '@/lib/format/time';
import { BellMenu } from './BellMenu';

/** In-app notifications: the outbox rows for this user, newest first (I1). */
export async function NotificationBell() {
  if (!(await getFeatures()).notifications) return null;
  const [inbox, t, locale] = await Promise.all([
    (await notificationService()).inbox(),
    getTranslations('notifications'),
    getLocale(),
  ]);
  const items = inbox.items.map((n) => ({
    id: n.id,
    unread: !n.readAt,
    text: t(`kinds.${n.kind}`, n.payload as Record<string, string>),
    when: formatDateTime(n.createdAt, locale),
  }));
  return <BellMenu items={items} unread={inbox.unread} />;
}
