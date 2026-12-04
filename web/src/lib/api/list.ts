import type { ServerList } from '@/components/ui/DataTable';
import type { paths } from './schema';

/** The GET query type of an API path, for services that pass a table's params through. */
export type QueryOf<P extends keyof paths> = NonNullable<
  paths[P] extends { get: { parameters: { query?: infer Q } } } ? Q : never
>;
/** The `sort` values an API path accepts. */
export type SortOf<P extends keyof paths> = NonNullable<QueryOf<P> extends { sort?: infer S } ? S : never>;

export type SearchParams = Record<string, string | string[] | undefined>;
export type ListParams<S extends string = string> = {
  q?: string;
  sort?: S;
  dir?: 'asc' | 'desc';
  page?: number;
  limit?: number;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

/**
 * The table's URL params (`?q=&sort=&dir=&page=&limit=`, optionally prefixed) as the API query.
 * Values are passed through as typed; the API validates them and answers 400 on nonsense.
 */
export function listParams<S extends string = string>(sp: SearchParams, prefix = ''): ListParams<S> {
  const dir = one(sp[`${prefix}dir`]);
  const page = Number(one(sp[`${prefix}page`]));
  const limit = Number(one(sp[`${prefix}limit`]));
  return {
    q: one(sp[`${prefix}q`]),
    sort: one(sp[`${prefix}sort`]) as S | undefined,
    dir: dir === 'asc' || dir === 'desc' ? dir : undefined,
    page: Number.isInteger(page) && page > 0 ? page : undefined,
    limit: [10, 25, 50].includes(limit) ? limit : undefined,
  };
}

/** What DataTable's server mode needs from an API list response plus the request it answered. */
export function serverList(
  res: { total: number; page: number; limit: number },
  params: ListParams,
  prefix?: string,
): ServerList {
  return {
    total: res.total,
    page: res.page,
    limit: res.limit,
    q: params.q,
    sort: params.sort,
    dir: params.dir,
    prefix,
  };
}
