import type { INotificationRepository } from './notification.repository.js';
import type { NotificationService } from './notification.service.js';

/** The outbox repository bound to the caller's transaction, when the container provides one. */
export function outbox(repos: object): INotificationRepository | undefined {
  return (repos as { notifications?: INotificationRepository }).notifications;
}

/** Services hold an optional notifier so unit tests run without one. */
export interface Notifies {
  notifier?: NotificationService;
}
