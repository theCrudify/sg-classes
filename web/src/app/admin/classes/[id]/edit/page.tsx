import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardTitle } from '@/components/ui/Card';
import { Money } from '@/components/ui/Money';
import { PageHeader } from '@/components/ui/States';
import { upsertPackageAction } from '@/features/classes/classes.actions';
import { classService } from '@/features/classes/classes.service';
import { ClassForm } from '@/features/classes/components/ClassForm';
import { getFeatures } from '@/features/meta/meta.service';
import { ApiError } from '@/lib/api/ApiClient';
import { PackageForm } from '../PackageForm';

/** Changing a class shows only the class: its form, the impact preview and its packages. */
export default async function EditClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('admin.classes');
  const tp = await getTranslations('admin.packages');
  const classes = await classService();
  const [cls, tutors, features] = await Promise.all([
    classes.get(id).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    classes.tutors(),
    getFeatures(),
  ]);
  if (cls.status === 'archived') notFound();
  const packages = features.packages ? await classes.packages(id) : { items: [] };
  return (
    <>
      <PageHeader
        eyebrow={cls.name}
        title={t('edit')}
        description={t('editHint')}
        action={
          <Link href={`/admin/classes/${id}`} className={buttonClass('ghost')}>
            <ArrowLeft />
            {t('backToClass')}
          </Link>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <ClassForm tutors={tutors} initial={cls} defaultPackageHours={cls.packageHours} />
        </Card>
        {features.packages && (
          <Card>
            <CardTitle description={tp('hint')}>{tp('title')}</CardTitle>
            <ul className="mb-4 flex flex-wrap gap-2">
              {packages.items.map((p) => (
                <li key={p.id}>
                  <Badge tone={p.isActive ? 'success' : 'muted'}>
                    {tp('option', { hours: p.hours })} · <Money amount={p.price} />
                  </Badge>
                </li>
              ))}
            </ul>
            <PackageForm action={upsertPackageAction.bind(null, id)} />
          </Card>
        )}
      </div>
    </>
  );
}
