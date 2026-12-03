'use server';

import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { logbookService } from './logbooks.service';
import { EntrySchema, RequestChangesSchema, SubmitSchema } from './logbooks.schema';

const fields = (form: FormData) => Object.fromEntries(form.entries());

export async function saveEntryAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(EntrySchema, fields(form));
  if (!p.ok) return p.result;
  const { lessonId, ...body } = p.data;
  return runAction(async () => {
    await (await logbookService()).upsertEntry(lessonId, body);
  }, ['/tutor/logbooks', '/tutor']);
}

export async function submitLogbookAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(SubmitSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await logbookService()).submit(p.data.id);
  }, ['/tutor/logbooks', '/tutor']);
}

export async function approveLogbookAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(SubmitSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await logbookService()).approve(p.data.id);
  }, ['/admin/logbooks', '/admin', '/admin/tutors']);
}

/** D4: a required note plus optional notes per entry (fields named entry:<lessonId>). */
export async function requestChangesAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(RequestChangesSchema, fields(form));
  if (!p.ok) return p.result;
  const entryNotes: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (k.startsWith('entry:') && typeof v === 'string' && v.trim())
      entryNotes[k.slice('entry:'.length)] = v.trim();
  }
  return runAction(async () => {
    await (await logbookService()).requestChanges(p.data.id, p.data.note, entryNotes);
  }, ['/admin/logbooks', '/admin']);
}
