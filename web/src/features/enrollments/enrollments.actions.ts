'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { enrollmentService } from './enrollments.service';

const EnrollSchema = z.object({ classId: z.uuid('invalid'), packageId: z.uuid('invalid').optional() });
const TopUpSchema = z.object({ enrollmentId: z.uuid('invalid'), packageId: z.uuid('required') });

export async function enrollAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = parseForm(EnrollSchema, {
    classId: form.get('classId'),
    packageId: form.get('packageId') || undefined,
  });
  if (!parsed.ok) return parsed.result;
  const result = await runAction(
    async () => (await enrollmentService()).enroll(parsed.data.classId, parsed.data.packageId),
    ['/student', '/student/catalog', '/student/invoices'],
  );
  if (!result.ok) return result;
  redirect('/student/invoices');
}

/** I1: a top-up for the chosen package; it replaces an unclaimed automatic top-up. */
export async function topUpAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const parsed = parseForm(TopUpSchema, {
    enrollmentId: form.get('enrollmentId'),
    packageId: form.get('packageId'),
  });
  if (!parsed.ok) return parsed.result;
  return runAction(async () => {
    await (await enrollmentService()).topUp(parsed.data.enrollmentId, parsed.data.packageId);
  }, ['/student', '/student/invoices']);
}
