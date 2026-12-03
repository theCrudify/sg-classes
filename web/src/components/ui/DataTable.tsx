'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { cn } from './cn';
import { Table, Td, Th, Tr } from './Table';

export type Column = { label: string; numeric?: boolean; sortable?: boolean };
/** `values` drive sort and search (one per column); `cells` are what is shown. */
export type Row = { id: string; values: (string | number | null)[]; cells: ReactNode[] };

const SIZES = [10, 25, 50];

export function compare(a: string | number | null, b: string | number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/** Rows that contain every word of the query, sorted, then sliced to one page. */
export function view(rows: Row[], query: string, sort: { col: number; dir: 1 | -1 } | null) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = words.length
    ? rows.filter((r) => {
        const text = r.values.join(' ').toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : rows;
  if (!sort) return hit;
  return [...hit].sort((a, b) => {
    const x = a.values[sort.col] ?? null;
    const y = b.values[sort.col] ?? null;
    // Empty values stay at the bottom whichever way the column is sorted.
    if (x === null || y === null) return compare(x, y);
    return sort.dir * compare(x, y);
  });
}

export function DataTable({
  caption,
  columns,
  rows,
  pageSize = 10,
}: {
  caption: string;
  columns: Column[];
  rows: Row[];
  pageSize?: number;
}) {
  const t = useTranslations('common.table');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<{ col: number; dir: 1 | -1 } | null>(null);
  const [size, setSize] = useState(pageSize);
  const [page, setPage] = useState(0);

  const shown = useMemo(() => view(rows, query, sort), [rows, query, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const current = Math.min(page, pages - 1);
  const start = current * size;
  const slice = shown.slice(start, start + size);

  const toggle = (col: number) => {
    setSort((s) => (s?.col !== col ? { col, dir: 1 } : s.dir === 1 ? { col, dir: -1 } : null));
    setPage(0);
  };

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-white shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cloud px-4 py-2.5 sm:px-5">
        <label className="relative w-full max-w-xs">
          <span className="sr-only">{t('search')}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder={t('search')}
            className="h-8 w-full rounded-[var(--radius-control)] border border-cloud bg-surface/60 pr-3 pl-8 text-xs text-navy outline-none transition-colors placeholder:text-muted/80 hover:border-navy/30 focus:border-navy focus:bg-white"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted">
          {t('perPage')}
          <select
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
            className="h-8 rounded-[var(--radius-control)] border border-cloud bg-white px-2 text-xs font-medium text-navy transition-colors hover:border-navy/30"
          >
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Table caption={caption} flush>
        <thead>
          <tr>
            <Th className="w-12">{t('number')}</Th>
            {columns.map((c, i) => {
              const active = sort?.col === i;
              const Icon = !active ? ArrowUpDown : sort.dir === 1 ? ArrowUp : ArrowDown;
              return (
                <Th
                  key={c.label + i}
                  numeric={c.numeric}
                  aria-sort={active ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                >
                  {c.sortable === false ? (
                    c.label
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggle(i)}
                      className={cn(
                        'inline-flex items-center gap-1 uppercase transition-colors hover:text-navy',
                        active && 'text-navy',
                      )}
                    >
                      {c.label}
                      <Icon className={cn('size-3', !active && 'opacity-40')} />
                    </button>
                  )}
                </Th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {slice.length === 0 ? (
            <tr>
              <Td colSpan={columns.length + 1} className="py-10 text-center text-sm text-muted">
                {t('noMatch', { query })}
              </Td>
            </tr>
          ) : (
            slice.map((r, i) => (
              <Tr key={r.id}>
                <Td className="num text-xs text-muted">{start + i + 1}</Td>
                {r.cells.map((cell, j) => (
                  <Td key={j} numeric={columns[j]?.numeric}>
                    {cell}
                  </Td>
                ))}
              </Tr>
            ))
          )}
        </tbody>
      </Table>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cloud bg-canvas/35 px-4 py-2.5 text-xs text-muted sm:px-5">
        <span className="num">
          {shown.length === 0
            ? t('empty')
            : t('range', { from: start + 1, to: start + slice.length, total: shown.length })}
        </span>
        <nav aria-label={t('pagination')} className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPage(current - 1)}
            disabled={current === 0}
            aria-label={t('previous')}
            className="grid size-7 place-items-center rounded-[var(--radius-control)] border border-cloud bg-white text-navy transition-colors hover:bg-canvas disabled:opacity-40"
          >
            <ChevronLeft className="size-3.5" />
          </button>
          {Array.from({ length: pages }, (_, p) => p)
            .filter((p) => p === 0 || p === pages - 1 || Math.abs(p - current) <= 1)
            .map((p, i, list) => (
              <span key={p} className="flex items-center gap-1">
                {i > 0 && p - list[i - 1]! > 1 && <span className="px-1">…</span>}
                <button
                  type="button"
                  onClick={() => setPage(p)}
                  aria-current={p === current ? 'page' : undefined}
                  className={cn(
                    'num grid h-7 min-w-7 place-items-center rounded-[var(--radius-control)] border px-2 text-xs font-medium transition-colors',
                    p === current
                      ? 'border-navy bg-navy text-white'
                      : 'border-cloud bg-white text-navy hover:bg-canvas',
                  )}
                >
                  {p + 1}
                </button>
              </span>
            ))}
          <button
            type="button"
            onClick={() => setPage(current + 1)}
            disabled={current >= pages - 1}
            aria-label={t('next')}
            className="grid size-7 place-items-center rounded-[var(--radius-control)] border border-cloud bg-white text-navy transition-colors hover:bg-canvas disabled:opacity-40"
          >
            <ChevronRight className="size-3.5" />
          </button>
        </nav>
      </div>
    </div>
  );
}
