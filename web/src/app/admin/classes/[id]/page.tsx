import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { Card, CardTitle } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Money } from '@/components/ui/Money';
import { PageHeader, Stat } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { archiveClassAction } from '@/features/classes/classes.actions';
import { ClassForm } from '@/features/classes/components/ClassForm';
import { classService } from '@/features/classes/classes.service';
import { ApiError } from '@/lib/api/ApiClient';

export default async function AdminClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getTranslations('admin.classes');
  const classes = await classService();
  const [cls, tutors] = await Promise.all([
    classes.get(id).catch((e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    }),
    classes.tutors(),
  ]);
  const archived = cls.status === 'archived';
  return (
    <>
      <PageHeader
        title={cls.name}
        action={
          <div className="flex items-center gap-3">
            <StatusBadge group="class_statuses" code={cls.status} />
            <ConfirmDialog
              trigger={archived ? t('reopen') : t('archive')}
              title={archived ? t('reopenTitle') : t('archiveTitle')}
              message={archived ? t('reopenMessage') : t('archiveMessage')}
              confirmLabel={archived ? t('reopen') : t('archive')}
              done={t('statusChanged')}
              action={archiveClassAction.bind(null, id)}
              hidden={{ status: archived ? 'active' : 'archived' }}
              variant={archived ? 'primary' : 'destructive'}
              triggerVariant="ghost"
            />
          </div>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <Stat label={t('seats')} value={`${cls.seatsTaken} / ${cls.capacity}`} />
        <Stat label={t('packagePrice')} value={<Money amount={cls.packagePrice} />} />
        <Stat label={t('breakEven')} value={cls.breakEvenSeats} />
        <Stat label={t('tutor')} value={<span className="text-base">{cls.tutorName}</span>} />
      </div>
      {!archived && (
        <Card>
          <CardTitle>{t('edit')}</CardTitle>
          <ClassForm tutors={tutors} initial={cls} defaultPackageHours={cls.packageHours} />
        </Card>
      )}
    </>
  );
}
