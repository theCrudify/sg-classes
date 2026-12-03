'use server';

import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { lessonService } from './lessons.service';
import { LessonReasonSchema, ScheduleSchema } from './lessons.schema';

const fields = (form: FormData) => Object.fromEntries(form.entries());

export async function scheduleLessonAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(ScheduleSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await lessonService()).schedule(p.data.classId, p.data.startsAt, p.data.endsAt);
  }, ['/tutor', '/tutor/schedule', '/tutor/logbooks']);
}

export async function tutorCancelAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(LessonReasonSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await lessonService()).tutorCancel(p.data.id, p.data.reason);
  }, ['/tutor', '/tutor/schedule']);
}

export async function adminCancelAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(LessonReasonSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await lessonService()).adminCancel(p.data.id, p.data.reason);
  }, ['/admin/classes']);
}

export async function adminVoidAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(LessonReasonSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await lessonService()).adminVoid(p.data.id, p.data.reason);
  }, ['/admin/classes', '/admin/students', '/admin']);
}
