import { describe, expect, it } from 'vitest';
import { compare, view, type Row } from './DataTable';

const row = (id: string, ...values: (string | number | null)[]): Row => ({ id, values, cells: [] });
const rows = [row('a', 'Citra Dewi', 1800000), row('b', 'Bima Pratama', 300000), row('c', 'Ayu', null)];

describe('DataTable view', () => {
  it('searches every word across columns, case-insensitively', () => {
    expect(view(rows, 'citra', null).map((r) => r.id)).toEqual(['a']);
    expect(view(rows, 'bima 300', null).map((r) => r.id)).toEqual(['b']);
    expect(view(rows, 'nobody', null)).toEqual([]);
  });
  it('sorts numbers numerically and puts nulls last both ways', () => {
    expect(view(rows, '', { col: 1, dir: 1 }).map((r) => r.id)).toEqual(['b', 'a', 'c']);
    expect(view(rows, '', { col: 1, dir: -1 }).map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(view(rows, '', { col: 0, dir: 1 }).map((r) => r.id)).toEqual(['c', 'b', 'a']);
  });
  it('compares mixed strings naturally', () => {
    expect(compare('INV-2', 'INV-10')).toBeLessThan(0);
  });
});
