import type { ReactNode } from 'react';
import { cn } from './cn';

export type Tone = 'neutral' | 'accent' | 'success' | 'danger' | 'muted';

// Tones map to theme tokens; status codes never map to colours directly (C4).
const tones: Record<Tone, string> = {
  neutral: 'bg-surface text-navy border-cloud',
  accent: 'bg-gold-soft text-navy border-gold',
  success: 'bg-success-soft text-success-strong border-success',
  danger: 'bg-danger-soft text-danger-strong border-danger',
  muted: 'bg-surface text-muted border-cloud',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
