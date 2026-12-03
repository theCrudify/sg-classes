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
    <nav aria-label="Main" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {groups.map((g, i) => (
        <div key={g.label ?? i}>
          {g.label && (
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-white/40">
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
                      'group relative flex items-center gap-2.5 rounded-[var(--radius-control)] px-3 py-2 text-[13px] transition-colors',
                      on
                        ? 'bg-white/[0.08] font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-[2.5px] before:rounded-r before:bg-gold'
                        : 'text-white/65 hover:bg-white/[0.04] hover:text-white',
                    )}
                  >
                    <Icon
                      className={cn(
                        'size-4 shrink-0 transition-colors',
                        on ? 'text-gold' : 'text-white/45 group-hover:text-white/80',
                      )}
                      aria-hidden
                    />
                    <span className="truncate">{item.label}</span>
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
    <div className="border-t border-white/[0.08] p-3">
      <div className="flex items-center gap-2.5 px-2 py-1.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-control)] bg-white/[0.08] text-xs font-semibold text-gold ring-1 ring-inset ring-white/15">
          {initials}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-white">{user.name}</span>
          <span className="block text-[11px] text-white/45">{user.role}</span>
        </span>
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-1">
        <Link
          href="/account/password"
          className="flex items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-white/[0.08] px-2 py-1.5 text-xs text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
        >
          <KeyRound className="size-3.5 text-white/50" aria-hidden />
          {labels.password}
        </Link>
        <form action={logout}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-[var(--radius-control)] border border-white/[0.08] px-2 py-1.5 text-xs text-white/70 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <LogOut className="size-3.5 text-white/50" aria-hidden />
            {labels.signOut}
          </button>
        </form>
      </div>
    </div>
  );

  const brand = (
    <Link href={home} className="flex h-13 items-center gap-2.5 border-b border-white/[0.08] px-4">
      <Image src="/brand/star-generation-mark.png" alt="" width={26} height={26} priority />
      <span className="flex items-baseline gap-1.5 leading-none">
        <span className="text-[14px] font-semibold tracking-tight text-white">Star Generation</span>
        <span className="text-[11px] font-medium text-gold/85">Classes</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* Phones: a top bar and a drawer. */}
      <div className="sticky top-0 z-30 flex h-13 items-center justify-between border-b border-white/10 bg-navy-deep pr-2 md:hidden">
        <Link href={home} className="flex items-center gap-2.5 px-4 py-2">
          <Image src="/brand/star-generation-mark.png" alt="" width={24} height={24} priority />
          <span className="text-sm font-semibold tracking-tight text-white">Star Generation</span>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={labels.menu}
          className="grid size-9 place-items-center rounded-[var(--radius-control)] text-white hover:bg-white/10"
        >
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label={labels.menu}
            className="absolute inset-0 bg-navy-deep/65 backdrop-blur-[1px]"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-68 flex-col bg-navy-deep shadow-[var(--shadow-pop)]">
            <div className="flex h-13 items-center justify-between border-b border-white/[0.08] pr-2">
              <Link href={home} onClick={() => setOpen(false)} className="flex items-center gap-2.5 px-4">
                <Image src="/brand/star-generation-mark.png" alt="" width={24} height={24} priority />
                <span className="text-sm font-semibold tracking-tight text-white">Star Generation</span>
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={labels.menu}
                className="grid size-9 place-items-center rounded-[var(--radius-control)] text-white hover:bg-white/10"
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
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-navy/15 bg-navy-deep md:flex">
        {brand}
        {nav}
        {userCard}
      </aside>
    </>
  );
}
