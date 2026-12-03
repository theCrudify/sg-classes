import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/States';
import { ClassForm } from '@/features/classes/components/ClassForm';
import { classService } from '@/features/classes/classes.service';
import { settingsService } from '@/features/settings/settings.service';

export default async function NewClassPage() {
  const t = await getTranslations('admin.classes');
  const [tutors, defaults] = await Promise.all([
    (await classService()).tutors(),
    (await settingsService()).int('default_package_hours'),
  ]);
  return (
    <>
      <PageHeader title={t('new')} />
      <Card>
        <ClassForm tutors={tutors} defaultPackageHours={defaults} />
      </Card>
    </>
  );
}
