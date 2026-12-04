import { ApiClient, ApiError, type ApiErrorBody } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type User = components['schemas']['User'];
export type CreateUser = components['schemas']['CreateUserBody'];

export class UserService {
  constructor(private readonly api: ApiClient) {}

  list(query: QueryOf<'/admin/users'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/users', { params: { query } }));
  }
  create(body: CreateUser) {
    return ApiClient.unwrap(this.api.http.POST('/admin/users', { body }));
  }
  setActive(id: string, isActive: boolean) {
    return ApiClient.unwrap(
      this.api.http.PATCH('/admin/users/{id}', { params: { path: { id } }, body: { isActive } }),
    );
  }
  async changePassword(password: string): Promise<void> {
    const { response, error } = await this.api.http.POST('/me/password', { body: { password } });
    if (!response.ok) {
      const body = (error as { error?: ApiErrorBody } | undefined)?.error;
      throw new ApiError(
        response.status,
        body ?? { code: 'INTERNAL', message: response.statusText, details: {} },
      );
    }
  }
}

export const userService = async () => new UserService(await getApi());
