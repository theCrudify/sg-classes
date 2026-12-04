'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { CircleCheck } from 'lucide-react';
import { Button } from './Button';
import { cn } from './cn';

type Tone = 'success' | 'danger';
type Options = { title?: string; onClose?: () => void };
type Notice = { id: number; text: string; tone: Tone } & Options;
const ToastContext = createContext<(text: string, tone?: Tone, options?: Options) => void>(() => undefined);

/**
 * A finished transaction is confirmed in a large dialog in the middle of the screen that the
 * person closes; problems stay a small notice. Both are announced to screen readers (C4).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('common');
  const [success, setSuccess] = useState<Notice | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const ok = useRef<HTMLButtonElement>(null);

  const push = useCallback((text: string, tone: Tone = 'success', options: Options = {}) => {
    const id = Date.now() + Math.random();
    if (tone === 'success') return setSuccess({ id, text, tone, ...options });
    setNotices((list) => [...list, { id, text, tone }]);
    setTimeout(() => setNotices((list) => list.filter((n) => n.id !== id)), 5000);
  }, []);

  const close = useCallback(() => {
    // Navigate after the state change, never inside it (React forbids routing during render).
    const after = success?.onClose;
    setSuccess(null);
    after?.();
  }, [success]);

  useEffect(() => {
    if (!success) return;
    ok.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [success, close]);

  return (
    <ToastContext.Provider value={push}>
      {children}
      {success && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-navy/45 p-4 backdrop-blur-[2px]"
          onClick={close}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="success-title"
            aria-describedby="success-text"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[var(--radius-card)] border border-cloud bg-white px-7 pt-8 pb-6 text-center shadow-[var(--shadow-pop)]"
          >
            <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-success-soft text-success-strong ring-8 ring-success-soft/40">
              <CircleCheck className="size-9" strokeWidth={2.2} />
            </span>
            <h2 id="success-title" className="text-xl font-semibold tracking-tight text-navy">
              {success.title ?? t('successTitle')}
            </h2>
            <p id="success-text" aria-live="assertive" className="mt-2 text-sm leading-relaxed text-muted">
              {success.text}
            </p>
            <Button ref={ok} className="mt-6 w-full" onClick={close}>
              {t('ok')}
            </Button>
          </div>
        </div>
      )}
      <div
        aria-live="polite"
        className="fixed right-4 bottom-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {notices.map((n) => (
          <div
            key={n.id}
            role="status"
            className={cn(
              'rounded-[var(--radius-control)] border border-cloud border-l-[3px] bg-white px-4 py-3 text-sm font-medium text-navy shadow-[var(--shadow-pop)]',
              n.tone === 'success' ? 'border-l-success' : 'border-l-danger',
            )}
          >
            {n.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
