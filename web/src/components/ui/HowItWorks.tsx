import { ChevronDown } from 'lucide-react';

/** A short numbered explanation of how a page's process works, folded until asked for. */
export function HowItWorks({ title, steps, open }: { title: string; steps: string[]; open?: boolean }) {
  return (
    <details
      open={open}
      className="group mb-5 overflow-hidden rounded-[var(--radius-card)] border border-cloud bg-white shadow-[var(--shadow-card)]"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-xs font-semibold text-navy transition-colors hover:bg-canvas/50 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <ol className="grid gap-3 border-t border-cloud bg-canvas/35 px-4 py-3.5 text-xs leading-relaxed text-navy sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span className="num mt-0.5 shrink-0 rounded-[4px] border border-cloud bg-white px-1.5 py-0.5 text-[10px] font-bold text-navy">
              0{i + 1}
            </span>
            <span className="text-muted">{s}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
