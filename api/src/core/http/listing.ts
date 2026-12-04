import { z } from 'zod';

/**
 * Every table in the web app is searched, sorted and paged here, not in the browser:
 * `?q=&sort=&dir=&page=&limit=` in, `{ items, total, page, limit }` out.
 * `sort` is an enum per endpoint, so only whitelisted columns ever reach ORDER BY.
 */
export const listQuery = <const S extends readonly [string, ...string[]]>(
  sorts: S,
  defaults: { sort: S[number]; dir: 'asc' | 'desc' },
) =>
  z.object({
    q: z.string().trim().max(100).optional(),
    sort: z.enum(sorts).default(defaults.sort as never),
    dir: z.enum(['asc', 'desc']).default(defaults.dir),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
  });

export interface ListQuery<S extends string = string> {
  q?: string | undefined;
  sort: S;
  dir: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface List<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export const listSchema = <T extends z.ZodType>(item: T, id: string) =>
  z
    .object({
      items: z.array(item),
      total: z.number().int(),
      page: z.number().int(),
      limit: z.number().int(),
    })
    .meta({ id });

/**
 * Rows selected with `count(*) over() as total_count`: one query gives the page and the total.
 * An empty page past the end still needs a total, so callers pass a count fallback.
 */
export function toList<R extends { total_count: number | bigint }, T>(
  rows: R[],
  q: ListQuery,
  map: (row: R) => T,
  totalWhenEmpty = 0,
): List<T> {
  return {
    items: rows.map(map),
    total: rows.length ? Number(rows[0]!.total_count) : totalWhenEmpty,
    page: q.page,
    limit: q.limit,
  };
}

type Value = string | number | boolean | null | undefined;

/**
 * For lists the API computes rather than reads (reports, per-month statements): rows are
 * bounded by the period, so they are searched, sorted and paged after computing.
 */
export function listInMemory<T, S extends string>(
  items: T[],
  q: ListQuery<S>,
  spec: { text: (item: T) => Value[]; sort: Record<S, (item: T) => Value> },
): List<T> {
  const words = (q.q ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length
    ? items.filter((i) => {
        const text = spec.text(i).join(' ').toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : items;
  const key = spec.sort[q.sort];
  const sign = q.dir === 'asc' ? 1 : -1;
  const sorted = [...hits].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    if (x === y) return 0;
    if (x === null || x === undefined) return 1;
    if (y === null || y === undefined) return -1;
    if (typeof x === 'number' && typeof y === 'number') return sign * (x - y);
    return sign * String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
  });
  const start = (q.page - 1) * q.limit;
  return { items: sorted.slice(start, start + q.limit), total: hits.length, page: q.page, limit: q.limit };
}
