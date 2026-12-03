import { ApiClient } from '@/lib/api/ApiClient';
import { getApi } from '@/lib/api/session';
import type { components } from '@/lib/api/schema';

export type StudentClass = components['schemas']['StudentClass'];
export type StudentClassDetail = components['schemas']['StudentClassDetail'];
export type LedgerEntry = components['schemas']['LedgerEntry'];

export class EnrollmentService {
  constructor(private readonly api: ApiClient) {}

  enroll(classId: string, packageId?: string) {
    return ApiClient.unwrap(this.api.http.POST('/student/enrollments', { body: { classId, packageId } }));
  }
  topUp(enrollmentId: string, packageId: string) {
    return ApiClient.unwrap(
      this.api.http.POST('/student/enrollments/{id}/top-up', {
        params: { path: { id: enrollmentId } },
        body: { packageId },
      }),
    );
  }
  async myClasses(): Promise<StudentClass[]> {
    return (await ApiClient.unwrap(this.api.http.GET('/student/classes'))).items;
  }
  myClass(classId: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/student/classes/{classId}', { params: { path: { classId } } }),
    );
  }
  ledger(classId: string, cursor?: string) {
    return ApiClient.unwrap(
      this.api.http.GET('/student/classes/{classId}/ledger', {
        params: { path: { classId }, query: { limit: 50, cursor } },
      }),
    );
  }
}

export const enrollmentService = async () => new EnrollmentService(await getApi());
