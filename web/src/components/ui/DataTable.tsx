'use client';

import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { cn } from './cn';
import { Table, Td, Th, Tr } from './Table';

/** `sortKey` is the API's `sort` value for this column; only columns with one can be sorted. */
export type Column = { label: string; numeric?: boolean; sortKey?: string };
/**
 * The API searches, sorts and pages (`?q=&sort=&dir=&page=&limit=`); the table only writes those
 * to the URL and the page fetches again. `prefix` keeps two tables on one page apart.
 */
export type ServerList = {
  total: number;
  page: number;
  limit: number;
  q?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  prefix?: string;
};
export type Row = { id: string; cells: ReactNode[] };

const SIZES = [10, 25, 50];

export function DataTable({
  caption,
  columns,
  rows,
  server,
}: {
  caption: string;
  columns: Column[];
  rows: Row[];
  server: ServerList;
}) {
  const t = useTranslations('common.table');
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(server.q ?? '');

  const p = server.prefix ?? '';
  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(p + k);
      else next.set(p + k, v);
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Search waits for the user to stop typing before asking the API.
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) return;
    const id = setTimeout(() => go({ q: query.trim() || null, page: null }), 350);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the query should trigger a search
  }, [query]);

  const sortCol = columns.findIndex((c) => c.sortKey && c.sortKey === server.sort);
  const sort = sortCol >= 0 ? { col: sortCol, dir: server.dir === 'desc' ? -1 : 1 } : null;
  const size = server.limit;
  const total = server.total;
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(server.page - 1, pages - 1);
  const start = current * size;
  const slice = rows;

  const sortable = (c: Column) => !!c.sortKey;
  // Click cycles ascending → descending → the API's default order.
  const toggle = (col: number) => {
    const next = sort?.col !== col ? 'asc' : sort.dir === 1 ? 'desc' : null;
    go({ sort: next ? columns[col]!.sortKey! : null, dir: next, page: null });
  };
  const setPage = (n: number) => go({ page: n > 0 ? String(n + 1) : null });
  const setSize = (n: number) => go({ limit: String(n), page: null });

  return (
    <div
      aria-busy={pending}
      className={cn(
        'overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-white shadow-[var(--shadow-card)] transition-opacity',
        pending && 'opacity-60',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cloud px-4 py-2.5 sm:px-5">
        <label className="relative w-full max-w-xs">
          <span className="sr-only">{t('search')}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              typed.current = true;
              setQuery(e.target.value);
            }}
            placeholder={t('search')}
            className="h-8 w-full rounded-[var(--radius-control)] border border-cloud bg-surface/60 pr-3 pl-8 text-xs text-navy outline-none transition-colors placeholder:text-muted/80 hover:border-navy/30 focus:border-navy focus:bg-white"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted">
          {t('perPage')}
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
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
                  {!sortable(c) ? (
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
          {total === 0 ? t('empty') : t('range', { from: start + 1, to: start + slice.length, total })}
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
