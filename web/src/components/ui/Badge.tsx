import type { ReactNode } from 'react';
import { cn } from './cn';

export type Tone = 'neutral' | 'accent' | 'success' | 'danger' | 'muted';

// Tones map to theme tokens; status codes never map to colours directly (C4).
const tones: Record<Tone, { pill: string; dot: string }> = {
  neutral: { pill: 'bg-canvas text-navy ring-cloud', dot: 'bg-navy' },
  accent: { pill: 'bg-gold-soft text-navy ring-gold/50', dot: 'bg-gold' },
  success: { pill: 'bg-success-soft text-success-strong ring-success/30', dot: 'bg-success' },
  danger: { pill: 'bg-danger-soft text-danger-strong ring-danger/30', dot: 'bg-danger' },
  muted: { pill: 'bg-white text-muted ring-cloud', dot: 'bg-muted' },
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        tones[tone].pill,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', tones[tone].dot)} />
      {children}
    </span>
  );
}
