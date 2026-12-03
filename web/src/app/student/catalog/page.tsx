import { getTranslations } from 'next-intl/server';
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
      <PageHeader title={t('title')} />
      {page.items.length === 0 ? (
        <EmptyState title={t('empty')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {page.items.map((c) => (
            <Card key={c.id} className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{c.name}</h2>
                <Badge tone={c.seatsLeft > 0 ? 'success' : 'danger'}>
                  {t('seatsLeft', { count: c.seatsLeft })}
                </Badge>
              </div>
              <p className="text-sm text-muted">{t('tutor', { name: c.tutorName })}</p>
              {c.description && <p className="text-sm">{c.description}</p>}
              <p className="text-sm">
                {t('package', { hours: c.packageHours })} ·{' '}
                <Money amount={c.packagePrice} className="font-semibold" />
              </p>
              <div>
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
