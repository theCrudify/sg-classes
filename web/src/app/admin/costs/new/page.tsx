import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/States';
import { classService } from '@/features/classes/classes.service';
import { getCodes, getFeatures } from '@/features/meta/meta.service';
import { currentMonthKey } from '@/lib/format/time';
import { CostForm } from '../CostForm';

/** Adding an operating cost shows only the form. */
export default async function NewCostPage() {
  if (!(await getFeatures()).costsForecast) notFound();
  const t = await getTranslations('admin.costs');
  const locale = await getLocale();
  const [classes, codes] = await Promise.all([
    (await classService()).list({ limit: 100, sort: 'name', dir: 'asc' }),
    getCodes(),
  ]);
  const categories = (codes.cost_categories ?? []).map((c) => ({
    code: c.code,
    label: locale === 'id' ? c.labelId : c.labelEn,
  }));
  return (
    <>
      <PageHeader
        eyebrow={t('title')}
        title={t('newTitle')}
        description={t('help')}
        action={
          <Link href="/admin/costs" className={buttonClass('ghost')}>
            <ArrowLeft />
            {t('backToList')}
          </Link>
        }
      />
      <Card className="max-w-3xl">
        <CostForm
          month={currentMonthKey()}
          classes={classes.items.map((c) => ({ id: c.id, name: c.name }))}
          categories={categories}
        />
      </Card>
    </>
  );
}
