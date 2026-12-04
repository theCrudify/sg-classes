import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { QueryOf } from '@/lib/api/list';

export class AuditService {
  constructor(private readonly api: ApiClient) {}

  list(query: QueryOf<'/admin/audit-log'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/audit-log', { params: { query } }));
  }
}

export const auditService = async () => new AuditService(await getApi());
