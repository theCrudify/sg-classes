import { getTranslations } from 'next-intl/server';
import { Clock, GraduationCap, Search, UserRound } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { EmptyState, PageHeader } from '@/components/ui/States';
import { Badge } from '@/components/ui/Badge';
import { classService } from '@/features/classes/classes.service';
import { formatRupiah } from '@/lib/format/money';
import { EnrollButton } from './EnrollButton';
import { getFeatures } from '@/features/meta/meta.service';

/** D6: public fields only; schedule, roster and logbooks stay hidden until payment. */
export default async function CatalogPage() {
  const t = await getTranslations('student.catalog');
  const [page, features] = await Promise.all([(await classService()).catalog(), getFeatures()]);
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      {page.items.length === 0 ? (
        <EmptyState icon={<Search />} title={t('empty')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {page.items.map((c) => (
            <Card key={c.id} className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-gold [&_svg]:size-5">
                  <GraduationCap />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg leading-snug font-semibold">{c.name}</h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                    <UserRound className="size-3.5" /> {t('tutor', { name: c.tutorName })}
                  </p>
                </div>
                <Badge tone={c.seatsLeft > 0 ? 'success' : 'danger'}>
                  {t('seatsLeft', { count: c.seatsLeft })}
                </Badge>
              </div>
              {c.description && <p className="text-sm leading-relaxed">{c.description}</p>}
              <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t border-cloud pt-4">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted uppercase">
                    <Clock className="size-3.5" /> {t('package', { hours: c.packageHours })}
                  </p>
                  <Money amount={c.packagePrice} className="text-2xl font-bold" />
                </div>
                {c.seatsLeft > 0 ? (
                  <EnrollButton
                    classId={c.id}
                    packages={features.packages ? c.packages.filter((p) => p.isActive) : []}
                    message={t('confirmMessage', {
                      className: c.name,
                      hours: c.packageHours,
                      amount: formatRupiah(c.packagePrice),
                    })}
                  />
                ) : (
                  <span className="text-sm text-muted">{t('full')}</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
