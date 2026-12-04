import { getTranslations } from 'next-intl/server';
import { Search } from 'lucide-react';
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
            <Card key={c.id} className="flex flex-col overflow-hidden p-0">
              <div className="flex flex-1 flex-col gap-3 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold leading-snug tracking-tight text-navy">
                      {c.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-muted">{t('tutor', { name: c.tutorName })}</p>
                  </div>
                  <Badge tone={c.seatsLeft > 0 ? 'success' : 'danger'}>
                    {t('seatsLeft', { count: c.seatsLeft })}
                  </Badge>
                </div>
                {c.description && <p className="text-sm leading-relaxed text-muted">{c.description}</p>}
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-cloud bg-canvas/45 px-5 py-3.5">
                <div>
                  <p className="text-[11px] font-medium text-muted">
                    {t('package', { hours: c.packageHours })}
                  </p>
                  <Money amount={c.packagePrice} className="text-lg font-semibold text-navy" />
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
                  <span className="text-xs font-medium text-muted">{t('full')}</span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
