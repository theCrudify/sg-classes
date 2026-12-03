'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Coins,
  FileText,
  GraduationCap,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ScrollText,
  Search,
  Settings,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from './cn';

const ICONS = {
  dashboard: LayoutDashboard,
  home: Home,
  classes: GraduationCap,
  students: Users,
  invoices: Receipt,
  refunds: FileText,
  logbooks: BookOpen,
  earnings: Coins,
  payouts: Wallet,
  reports: BarChart3,
  costs: ClipboardList,
  users: Users,
  audit: ScrollText,
  settings: Settings,
  schedule: CalendarDays,
  catalog: Search,
} satisfies Record<string, LucideIcon>;
export type NavIcon = keyof typeof ICONS;

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
}
export interface NavGroup {
  label?: string;
  items: NavItem[];
}

/** Navy sidebar with the star mark and the signed-in user; a drawer on phones (375px). */
export function Sidebar({
  groups,
  home,
  user,
  labels,
  logout,
}: {
  groups: NavGroup[];
  home: string;
  user: { name: string; role: string };
  labels: { password: string; signOut: string; menu: string };
  logout: () => Promise<void>;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === home ? path === href : path.startsWith(href));
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('');

  const nav = (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-4">
      {groups.map((g, i) => (
        <div key={g.label ?? i}>
          {g.label && (
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/40">
              {g.label}
            </p>
          )}
          <ul className="flex flex-col gap-0.5">
            {g.items.map((item) => {
              const Icon = ICONS[item.icon];
              const on = active(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={on ? 'page' : undefined}
                    className={cn(
                      'group flex items-center gap-3 rounded-[var(--radius-card)] px-3 py-1.5 text-sm transition-colors',
                      on
                        ? 'bg-white/10 font-semibold text-white'
                        : 'text-white/70 hover:bg-white/5 hover:text-white',
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        on ? 'text-gold' : 'text-white/50 group-hover:text-white/80',
                      )}
                      aria-hidden
                    />
                    {item.label}
                    {on && <span aria-hidden className="ml-auto size-1.5 rounded-full bg-gold" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const userCard = (
    <div className="border-t border-white/10 p-3">
      <div className="flex items-center gap-3 rounded-[var(--radius-card)] px-2 py-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold text-sm font-bold text-navy">
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{user.name}</span>
          <span className="block text-xs text-white/50">{user.role}</span>
        </span>
      </div>
      <div className="mt-1 flex gap-1">
        <Link
          href="/account/password"
          className="flex flex-1 items-center justify-center gap-2 rounded-[var(--radius-card)] px-2 py-1.5 text-xs text-white/70 hover:bg-white/5 hover:text-white"
        >
          <KeyRound className="size-3.5" aria-hidden />
          {labels.password}
        </Link>
        <form action={logout} className="flex-1">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-card)] px-2 py-1.5 text-xs text-white/70 hover:bg-white/5 hover:text-white"
          >
            <LogOut className="size-3.5" aria-hidden />
            {labels.signOut}
          </button>
        </form>
      </div>
    </div>
  );

  const brand = (
    <Link href={home} className="flex items-center gap-2.5 px-5 py-5">
      <Image src="/brand/star-generation-mark.png" alt="" width={30} height={30} priority />
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-wide text-white">STAR GENERATION</span>
        <span className="block text-[11px] text-white/50">Classes</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* Phones: a top bar and a drawer. */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-navy-deep px-2 md:hidden">
        {brand}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={labels.menu}
          className="grid size-10 place-items-center rounded-[var(--radius-card)] text-white hover:bg-white/10"
        >
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={labels.menu}
            className="absolute inset-0 bg-navy-deep/60"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-navy-deep shadow-[var(--shadow-pop)]">
            <div className="flex items-center justify-between pr-2">
              {brand}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={labels.menu}
                className="grid size-10 place-items-center rounded-[var(--radius-card)] text-white hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
            </div>
            {nav}
            {userCard}
          </aside>
        </div>
      )}
      {/* Desktop: a fixed column. */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-navy-deep md:flex">
        {brand}
        {nav}
        {userCard}
      </aside>
    </>
  );
}
