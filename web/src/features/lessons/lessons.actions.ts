'use server';

import { parseForm, runAction } from '@/features/shared/action';
import type { ActionResult } from '@/lib/api/errors';
import { lessonService } from './lessons.service';
import { ChangeSchema, LessonReasonSchema, ScheduleSchema } from './lessons.schema';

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

export async function rescheduleAction(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const p = parseForm(ChangeSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (await lessonService()).reschedule(p.data.id, p.data.startsAt, p.data.endsAt);
  }, ['/tutor', '/tutor/schedule']);
}

/** Admin: reschedule, or hand one lesson to a substitute tutor (D2). */
export async function adminChangeLessonAction(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const p = parseForm(ChangeSchema, fields(form));
  if (!p.ok) return p.result;
  return runAction(async () => {
    await (
      await lessonService()
    ).adminChange(p.data.id, { startsAt: p.data.startsAt, endsAt: p.data.endsAt, tutorId: p.data.tutorId });
  }, ['/admin/classes']);
}
