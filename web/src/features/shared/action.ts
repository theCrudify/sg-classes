import 'server-only';
import { revalidatePath } from 'next/cache';
import type { z } from 'zod';
import { ApiError } from '@/lib/api/ApiClient';
import { toActionError, type ActionResult } from '@/lib/api/errors';

type Parsed<T> = { ok: true; data: T } | { ok: false; result: ActionResult<never> };

/** Zod check of form input before the API call; messages are validation.* keys (C9). */
export function parseForm<S extends z.ZodType>(schema: S, input: unknown): Parsed<z.infer<S>> {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, data: r.data };
  const fieldErrors: Record<string, string[]> = {};
  for (const i of r.error.issues) (fieldErrors[String(i.path[0] ?? 'form')] ??= []).push(i.message);
  return { ok: false, result: { ok: false, error: { code: 'VALIDATION_FAILED', fieldErrors } } };
}

/** Controller step of a Server Action: one service call, revalidate, { ok } | { error }. */
export async function runAction<T>(fn: () => Promise<T>, paths: string[] = []): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    for (const p of paths) revalidatePath(p);
    return { ok: true, data };
  } catch (e) {
    if (e instanceof ApiError) return { ok: false, error: toActionError(e) };
    throw e;
  }
}
