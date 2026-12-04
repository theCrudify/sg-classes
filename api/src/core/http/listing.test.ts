import { describe, expect, it } from 'vitest';
import { likePattern } from '../db/listSql.js';
import { listInMemory, listQuery, toList } from './listing.js';

const Q = listQuery(['name', 'amount'], { sort: 'name', dir: 'asc' });
const rows = [
  { name: 'Math A', amount: 300 },
  { name: 'physics', amount: null },
  { name: 'Math B', amount: 100 },
  { name: 'Chemistry', amount: 200 },
];
const spec = {
  text: (r: (typeof rows)[number]) => [r.name],
  sort: { name: (r: (typeof rows)[number]) => r.name, amount: (r: (typeof rows)[number]) => r.amount },
};

describe('listing', () => {
  it('fills defaults and rejects sorts outside the whitelist', () => {
    expect(Q.parse({})).toEqual({ sort: 'name', dir: 'asc', page: 1, limit: 10 });
    expect(Q.safeParse({ sort: 'id; drop table x' }).success).toBe(false);
    expect(Q.safeParse({ limit: '101' }).success).toBe(false);
    expect(Q.parse({ page: '3', q: '  math ' })).toMatchObject({ page: 3, q: 'math' });
  });

  it('escapes LIKE wildcards in the search', () => {
    expect(likePattern(undefined)).toBeNull();
    expect(likePattern('50%_a\\b')).toBe('%50\\%\\_a\\\\b%');
  });

  it('searches every word, sorts with empty values last, and pages', () => {
    const q = Q.parse({ q: 'math', sort: 'amount', dir: 'desc' });
    expect(listInMemory(rows, q, spec).items.map((r) => r.name)).toEqual(['Math A', 'Math B']);
    const asc = listInMemory(rows, Q.parse({ sort: 'amount', dir: 'asc' }), spec);
    expect(asc.items.map((r) => r.amount)).toEqual([100, 200, 300, null]);
    const p2 = listInMemory(rows, Q.parse({ limit: '3', page: '2' }), spec);
    expect(p2).toMatchObject({ total: 4, page: 2, limit: 3 });
    expect(p2.items.map((r) => r.name)).toEqual(['physics']);
  });

  it('reads the total from the window count, or the fallback on an empty page', () => {
    const q = Q.parse({ page: '2' });
    expect(toList([{ id: 1, total_count: 12n }], q, (r) => r.id)).toEqual({
      items: [1],
      total: 12,
      page: 2,
      limit: 10,
    });
    expect(toList([], q, (r: { total_count: number }) => r, 12).total).toBe(12);
  });
});
