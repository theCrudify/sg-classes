import { CircleHelp } from 'lucide-react';

/** A short numbered explanation of how a page's process works, folded until asked for. */
export function HowItWorks({ title, steps, open }: { title: string; steps: string[]; open?: boolean }) {
  return (
    <details
      open={open}
      className="group mb-5 rounded-[var(--radius-card)] border border-cloud bg-white px-4 py-3 text-sm"
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-navy [&::-webkit-details-marker]:hidden">
        <CircleHelp className="size-4 text-muted" />
        {title}
        <span className="ml-auto text-xs font-normal text-muted group-open:hidden">▾</span>
        <span className="ml-auto hidden text-xs font-normal text-muted group-open:inline">▴</span>
      </summary>
      <ol className="mt-3 flex flex-col gap-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 leading-relaxed">
            <span className="num grid size-5 shrink-0 place-items-center rounded-full bg-navy text-[11px] font-semibold text-white">
              {i + 1}
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
