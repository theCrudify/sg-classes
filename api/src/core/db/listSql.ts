import { Prisma } from '../../generated/prisma/client.js';
import type { ListQuery } from '../http/listing.js';

/** `%q%` for ILIKE with the user's own % and _ taken literally; null when there is no query. */
export function likePattern(q: string | undefined): string | null {
  if (!q) return null;
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** ORDER BY the whitelisted expression for `sort`, nulls last, `id` as the tie-break so pages never overlap. */
export function orderBy<S extends string>(
  columns: Record<S, Prisma.Sql>,
  q: ListQuery<S>,
  tieBreak: Prisma.Sql,
) {
  return Prisma.sql`order by ${columns[q.sort]} ${Prisma.raw(q.dir === 'asc' ? 'asc' : 'desc')} nulls last, ${tieBreak} ${Prisma.raw(q.dir === 'asc' ? 'asc' : 'desc')}`;
}

export function limitOffset(q: ListQuery) {
  return Prisma.sql`limit ${q.limit} offset ${(q.page - 1) * q.limit}`;
}
