import { getTranslations } from 'next-intl/server';
import { Lightbulb, ListChecks, MessageSquareText } from 'lucide-react';

type Entry = { topic: string; activities: string; observation: string; recommendation: string };

/** A written entry read-only: topic, then the three notes side by side. Text is shown as written. */
export async function EntryView({ entry }: { entry: Entry }) {
  const t = await getTranslations('logbook');
  const parts = [
    { key: 'activities', icon: <ListChecks />, text: entry.activities },
    { key: 'observation', icon: <MessageSquareText />, text: entry.observation },
    { key: 'recommendation', icon: <Lightbulb />, text: entry.recommendation },
  ] as const;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-base font-semibold">{entry.topic}</h2>
      <dl className="grid gap-3 text-sm lg:grid-cols-3">
        {parts.map((p) => (
          <div key={p.key} className="rounded-lg bg-canvas px-3 py-2.5">
            <dt className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-navy/70 [&_svg]:size-3.5">
              {p.icon}
              {t(p.key)}
            </dt>
            <dd className="leading-relaxed whitespace-pre-line">{p.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
