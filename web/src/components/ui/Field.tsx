import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from './cn';

const control =
  'w-full rounded-[var(--radius-control)] border border-cloud bg-white px-3 py-2 text-sm text-navy shadow-2xs transition-colors placeholder:text-muted/70 hover:border-navy/30 focus-visible:border-navy aria-[invalid=true]:border-danger read-only:bg-canvas/50';

/** Every input has a visible label; errors render in place and are announced (C4, C6). */
export function Field({
  id,
  label,
  hint,
  errors,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  errors?: string[];
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-navy">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-muted">{hint}</p>}
      {errors?.map((e) => (
        <p key={e} id={`${id}-error`} className="text-xs font-medium text-danger-strong" role="alert">
          {e}
        </p>
      ))}
    </div>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, 'h-9', className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(control, 'h-9 py-1.5', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  // `rows` sets the height when given; otherwise a comfortable default.
  return <textarea className={cn(control, 'resize-y', !props.rows && 'min-h-24', className)} {...props} />;
}

/** A datetime-local read as WIB whatever the browser's zone; the action adds +07:00 (C3). */
export function DateTimeInputWIB(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <div className="flex items-center gap-2">
      <Input type="datetime-local" step={900} {...props} className="min-w-0 flex-1" />
      <span className="shrink-0 rounded-[var(--radius-control)] border border-cloud bg-canvas px-2 py-1 text-[11px] font-semibold tracking-wide text-muted">
        WIB
      </span>
    </div>
  );
}
