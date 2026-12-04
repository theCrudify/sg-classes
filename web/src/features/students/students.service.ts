import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { QueryOf } from '@/lib/api/list';

export class StudentService {
  constructor(private readonly api: ApiClient) {}

  list(query: QueryOf<'/admin/students'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/students', { params: { query } }));
  }
  ledger(id: string, query: QueryOf<'/admin/students/{id}/ledger'>) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/students/{id}/ledger', { params: { path: { id }, query } }),
    );
  }
  get(id: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/students/{id}', { params: { path: { id } } }));
  }
}

export const studentService = async () => new StudentService(await getApi());
