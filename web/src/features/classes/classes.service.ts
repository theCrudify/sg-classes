import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type AdminClass = components['schemas']['AdminClass'];
export type CatalogClass = components['schemas']['CatalogClass'];
export type ClassPatch = components['schemas']['ClassPatchBody'];
export type CreateClass = components['schemas']['CreateClassBody'];
export type ChangeImpact = components['schemas']['ClassChangeImpact'];
export type Tutor = components['schemas']['Tutor'];

export class ClassService {
  constructor(private readonly api: ApiClient) {}

  catalog(cursor?: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/student/catalog', { params: { query: { limit: 50, cursor } } }),
    );
  }
  list(query: QueryOf<'/admin/classes'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/classes', { params: { query } }));
  }
  students(id: string, query: QueryOf<'/admin/classes/{id}/students'>) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/classes/{id}/students', { params: { path: { id }, query } }),
    );
  }
  get(id: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/classes/{id}', { params: { path: { id } } }));
  }
  async tutors(): Promise<Tutor[]> {
    return (await ApiClient.unwrap(this.api.http.GET('/admin/tutors'))).items;
  }
  create(body: CreateClass) {
    return ApiClient.unwrap(this.api.http.POST('/admin/classes', { body }));
  }
  previewChange(id: string, body: ClassPatch) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/classes/{id}/preview-change', { params: { path: { id } }, body }),
    );
  }
  packages(id: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/classes/{id}/packages', { params: { path: { id } } }));
  }
  upsertPackage(id: string, hours: number, isActive: boolean) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/classes/{id}/packages', {
        params: { path: { id } },
        body: { hours, isActive },
      }),
    );
  }
  attendance(id: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/classes/{id}/attendance', { params: { path: { id } } }),
    );
  }
  update(id: string, body: ClassPatch) {
    return ApiClient.unwrap(this.api.http.PATCH('/admin/classes/{id}', { params: { path: { id } }, body }));
  }
}

export const classService = async () => new ClassService(await getApi());
