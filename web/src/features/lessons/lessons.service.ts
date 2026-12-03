import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type StaffLesson = components['schemas']['StaffLesson'];
export type TutorClass = components['schemas']['TutorClass'];

export class LessonService {
  constructor(private readonly api: ApiClient) {}

  tutorLessons(range: { from?: string; to?: string; cursor?: string } = {}) {
    return ApiClient.unwrap(
      this.api.http.GET('/tutor/lessons', { params: { query: { limit: 100, ...range } } }),
    );
  }
  tutorClasses() {
    return ApiClient.unwrap(this.api.http.GET('/tutor/classes', { params: { query: { limit: 100 } } }));
  }
  tutorClass(classId: string) {
    return ApiClient.unwrap(this.api.http.GET('/tutor/classes/{classId}', { params: { path: { classId } } }));
  }
  schedule(classId: string, startsAt: string, endsAt: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/tutor/classes/{classId}/lessons', {
        params: { path: { classId } },
        body: { startsAt, endsAt },
      }),
    );
  }
  reschedule(id: string, startsAt: string, endsAt: string) {
    return ApiClient.unwrap(
      this.api.http.PATCH('/tutor/lessons/{id}', { params: { path: { id } }, body: { startsAt, endsAt } }),
    );
  }
  adminChange(id: string, body: { startsAt?: string; endsAt?: string; tutorId?: string }) {
    return ApiClient.unwrap(this.api.http.PATCH('/admin/lessons/{id}', { params: { path: { id } }, body }));
  }
  tutorCancel(id: string, reason: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/tutor/lessons/{id}/cancel', { params: { path: { id } }, body: { reason } }),
    );
  }
  adminLessons(query: { classId?: string; from?: string; to?: string; cursor?: string }) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/lessons', { params: { query: { limit: 100, ...query } } }),
    );
  }
  adminCancel(id: string, reason: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/lessons/{id}/cancel', { params: { path: { id } }, body: { reason } }),
    );
  }
  adminVoid(id: string, reason: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/lessons/{id}/void', { params: { path: { id } }, body: { reason } }),
    );
  }
}

export const lessonService = async () => new LessonService(await getApi());
