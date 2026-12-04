'use server';

import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { classService, type ChangeImpact } from './classes.service';
import { ClassFormSchema, formToObject } from './classes.schema';

/** Returns the new class's id; the form confirms in a dialog, then opens the class. */
export async function createClassAction(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(ClassFormSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  const result = await runAction(async () => (await classService()).create(parsed.data), ['/admin/classes']);
  return result.ok ? { ok: true, data: { id: result.data!.id } } : result;
}

/** Dry run of the same edit: the impact dialog shows exactly what saving applies (D2). */
export async function previewClassChangeAction(
  id: string,
  form: FormData,
): Promise<ActionResult<ChangeImpact>> {
  const parsed = parseForm(ClassFormSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  return runAction(async () => (await classService()).previewChange(id, parsed.data));
}

export async function updateClassAction(id: string, form: FormData): Promise<ActionResult> {
  const parsed = parseForm(ClassFormSchema, formToObject(form));
  if (!parsed.ok) return parsed.result;
  return runAction(async () => {
    await (await classService()).update(id, parsed.data);
  }, ['/admin/classes', `/admin/classes/${id}`]);
}

/** I1: offer or withdraw a package size. */
export async function upsertPackageAction(
  id: string,
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const hours = Number(form.get('hours'));
  if (!Number.isInteger(hours) || hours < 1 || hours > 200)
    return { ok: false, error: { code: 'VALIDATION_FAILED', fieldErrors: { hours: ['positive'] } } };
  return runAction(async () => {
    await (await classService()).upsertPackage(id, hours, form.get('isActive') !== 'false');
  }, [`/admin/classes/${id}`, '/student/catalog']);
}

export async function archiveClassAction(
  id: string,
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const status = form.get('status') === 'active' ? 'active' : 'archived';
  return runAction(async () => {
    await (await classService()).update(id, { status, confirmUnprofitable: false });
  }, ['/admin/classes', `/admin/classes/${id}`, '/student/catalog']);
}
