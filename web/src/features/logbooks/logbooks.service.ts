import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';
import type { QueryOf } from '@/lib/api/list';

export type TutorLogbook = components['schemas']['TutorLogbook'];
export type TutorLogbookRow = components['schemas']['TutorLogbookRow'];
export type LogbookDetail = components['schemas']['LogbookDetail'];
export type LogbookSummary = components['schemas']['LogbookSummary'];
export type EarningsPreview = components['schemas']['EarningsPreview'];
export type LogbookStatus = LogbookSummary['status'];
export type EntryBody = components['schemas']['EntryBody'];

export class LogbookService {
  constructor(private readonly api: ApiClient) {}

  // Student
  async studentList(classId: string) {
    return (
      await ApiClient.unwrap(
        this.api.http.GET('/student/classes/{classId}/logbooks', { params: { path: { classId } } }),
      )
    ).items;
  }
  studentDetail(id: string) {
    return ApiClient.unwrap(this.api.http.GET('/student/logbooks/{id}', { params: { path: { id } } }));
  }
  // Tutor
  tutorList(query: QueryOf<'/tutor/logbooks'> = {}) {
    return ApiClient.unwrap(this.api.http.GET('/tutor/logbooks', { params: { query } }));
  }
  month(classId: string, month: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/tutor/classes/{classId}/logbooks/{month}', {
        params: { path: { classId, month } },
      }),
    );
  }
  upsertEntry(lessonId: string, body: EntryBody) {
    return ApiClient.unwrap(
      this.api.http.PUT('/tutor/lessons/{id}/entry', { params: { path: { id: lessonId } }, body }),
    );
  }
  attendance(lessonId: string, records: { enrollmentId: string; present: boolean }[]) {
    return ApiClient.unwrap(
      this.api.http.PUT('/tutor/lessons/{id}/attendance', {
        params: { path: { id: lessonId } },
        body: { records },
      }),
    );
  }
  submit(id: string) {
    return ApiClient.unwrap(this.api.http.POST('/tutor/logbooks/{id}/submit', { params: { path: { id } } }));
  }
  // Admin
  list(query: QueryOf<'/admin/logbooks'>) {
    return ApiClient.unwrap(this.api.http.GET('/admin/logbooks', { params: { query } }));
  }
  detail(id: string) {
    return ApiClient.unwrap(this.api.http.GET('/admin/logbooks/{id}', { params: { path: { id } } }));
  }
  preview(id: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/admin/logbooks/{id}/earnings-preview', { params: { path: { id } } }),
    );
  }
  approve(id: string) {
    return ApiClient.unwrap(this.api.http.POST('/admin/logbooks/{id}/approve', { params: { path: { id } } }));
  }
  requestChanges(id: string, note: string, entryNotes: Record<string, string>) {
    return ApiClient.unwrap(
      this.api.http.POST('/admin/logbooks/{id}/request-changes', {
        params: { path: { id } },
        body: { note, entryNotes },
      }),
    );
  }
}

export const logbookService = async () => new LogbookService(await getApi());
