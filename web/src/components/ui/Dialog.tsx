'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Native modal dialog: the browser traps focus and Escape closes it (C4). */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-cloud bg-white p-0 text-navy shadow-[var(--shadow-pop)] backdrop:bg-navy-deep/45"
    >
      <div className="border-b border-cloud bg-canvas/35 px-5 py-3.5">
        <h2 id="dialog-title" className="text-base font-semibold tracking-tight text-navy">
          {title}
        </h2>
      </div>
      <div className="flex flex-col gap-4 p-5">{children}</div>
    </dialog>
  );
}
