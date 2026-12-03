'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { enrollmentService } from './enrollments.service';

const EnrollSchema = z.object({ classId: z.uuid('invalid') });

export async function enrollAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = parseForm(EnrollSchema, { classId: form.get('classId') });
  if (!parsed.ok) return parsed.result;
  const result = await runAction(
    async () => (await enrollmentService()).enroll(parsed.data.classId),
    ['/student', '/student/catalog', '/student/invoices'],
  );
  if (!result.ok) return result;
  redirect('/student/invoices');
}
