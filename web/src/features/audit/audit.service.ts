import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';

export class AuditService {
  constructor(private readonly api: ApiClient) {}

  list(cursor?: string, entity?: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/audit-log', { params: { query: { limit: 50, cursor, entity } } }),
    );
  }
}

export const auditService = async () => new AuditService(await getApi());
