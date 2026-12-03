import { z } from 'zod';
import { ValidationError } from '../errors/AppError.js';

/** Every list is paginated: limit 50 by default, 100 at most, keyset cursor on (created_at, id). */
export const PageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(200).optional(),
});
export type PageQueryDto = z.infer<typeof PageQuery>;

export interface Cursor {
  createdAt: Date;
  id: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export const pageSchema = <T extends z.ZodType>(item: T, id: string) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() }).meta({ id });

export function encodeCursor(c: Cursor): string {
  return Buffer.from(`${c.createdAt.toISOString()}|${c.id}`).toString('base64url');
}

export function decodeCursor(raw: string | undefined): Cursor | undefined {
  if (!raw) return undefined;
  const [iso, id] = Buffer.from(raw, 'base64url').toString().split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime())) throw new ValidationError('The page cursor is invalid.');
  return { createdAt, id };
}

/** Prisma where-clause for rows after the cursor, newest first. */
export function afterCursor(c: Cursor | undefined) {
  if (!c) return {};
  return {
    OR: [{ created_at: { lt: c.createdAt } }, { created_at: c.createdAt, id: { lt: c.id } }],
  };
}

/** Repositories fetch limit + 1 rows; this trims the extra row and builds the next cursor. */
export function toPage<R extends { created_at: Date; id: string }, T>(
  rows: R[],
  limit: number,
  map: (row: R) => T,
): Page<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items: items.map(map),
    nextCursor:
      rows.length > limit && last ? encodeCursor({ createdAt: last.created_at, id: last.id }) : null,
  };
}

export const NEWEST_FIRST = [{ created_at: 'desc' as const }, { id: 'desc' as const }];
