'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from './cn';

export interface NavItem {
  href: string;
  label: string;
}

/** Navy sidebar with the star mark; a scrollable top bar on phones (375px). */
export function Sidebar({ items, home }: { items: NavItem[]; home: string }) {
  const path = usePathname();
  const active = (href: string) => (href === home ? path === href : path.startsWith(href));
  return (
    <nav aria-label="Main" className="bg-navy text-white md:min-h-screen md:w-60 md:shrink-0">
      <div className="flex items-center gap-2 px-4 py-4">
        <Image src="/brand/star-generation-mark.png" alt="" width={28} height={28} priority />
        <span className="font-semibold">Star Generation</span>
      </div>
      <ul className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active(item.href) ? 'page' : undefined}
              className={cn(
                'block whitespace-nowrap rounded-[var(--radius-card)] border-l-4 px-3 py-2 text-sm',
                active(item.href)
                  ? 'border-gold bg-navy-strong font-semibold'
                  : 'border-transparent hover:bg-navy-strong',
              )}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
