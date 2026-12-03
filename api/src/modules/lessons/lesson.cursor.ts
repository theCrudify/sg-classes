import { ValidationError } from '../../core/errors/AppError.js';
import type { LessonKey } from './lesson.repository.js';

export function encodeLessonCursor(r: { starts_at: Date; id: string }): string {
  return Buffer.from(`${r.starts_at.toISOString()}|${r.id}`).toString('base64url');
}

export function decodeLessonCursor(raw: string | undefined): LessonKey | undefined {
  if (!raw) return undefined;
  const [iso, id] = Buffer.from(raw, 'base64url').toString().split('|');
  const startsAt = new Date(iso ?? '');
  if (!id || Number.isNaN(startsAt.getTime())) throw new ValidationError('The page cursor is invalid.');
  return { startsAt, id };
}
