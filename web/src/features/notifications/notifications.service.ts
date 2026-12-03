import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type InboxItem = components['schemas']['InboxItem'];

export class NotificationService {
  constructor(private readonly api: ApiClient) {}

  inbox() {
    return ApiClient.unwrap(this.api.http.GET('/me/notifications', { params: { query: { limit: 10 } } }));
  }
  markRead(id: string) {
    return ApiClient.unwrap(this.api.http.POST('/me/notifications/{id}/read', { params: { path: { id } } }));
  }
}

export const notificationService = async () => new NotificationService(await getApi());
