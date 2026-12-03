'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { cn } from './cn';

type ToastItem = { id: number; text: string; tone: 'success' | 'danger' };
const ToastContext = createContext<(text: string, tone?: ToastItem['tone']) => void>(() => undefined);

/** Toasts live in an aria-live region so screen readers announce them (C4). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, tone: ToastItem['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setItems((list) => [...list, { id, text, tone }]);
    setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'rounded-[var(--radius-control)] border border-cloud border-l-[3px] bg-white px-4 py-3 text-sm font-medium text-navy shadow-[var(--shadow-pop)]',
              t.tone === 'success' ? 'border-l-success' : 'border-l-danger',
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
