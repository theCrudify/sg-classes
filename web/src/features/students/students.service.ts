import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';

export class StudentService {
  constructor(private readonly api: ApiClient) {}

  list(cursor?: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/students', { params: { query: { limit: 50, cursor } } }),
    );
  }
  get(id: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/students/{id}', { params: { path: { id } } }));
  }
}

export const studentService = async () => new StudentService(await getApi());
