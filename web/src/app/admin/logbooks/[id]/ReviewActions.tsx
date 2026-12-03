'use client';

import { useTranslations } from 'next-intl';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Field, Textarea } from '@/components/ui/Field';
import { approveLogbookAction, requestChangesAction } from '@/features/logbooks/logbooks.actions';
import { formatRupiah } from '@/lib/format/money';

/** Approve shows the earnings total; Request changes needs a note and allows notes per entry (D4). */
export function ReviewActions({
  id,
  total,
  lessons,
  lessonsLabel,
}: {
  id: string;
  total: number;
  lessons: { id: string; label: string }[];
  lessonsLabel: string;
}) {
  const t = useTranslations('admin.review');
  return (
    <div className="flex flex-wrap gap-2">
      <ConfirmDialog
        trigger={t('approve')}
        title={t('approveTitle')}
        message={t('approveMessage', { total: formatRupiah(total), lessons: lessonsLabel })}
        confirmLabel={t('approve')}
        done={t('approved')}
        action={approveLogbookAction}
        hidden={{ id }}
        triggerVariant="primary"
      />
      <ConfirmDialog
        trigger={t('requestChanges')}
        title={t('requestTitle')}
        message={t('requestMessage')}
        confirmLabel={t('send')}
        done={t('sent')}
        action={requestChangesAction}
        hidden={{ id }}
        triggerVariant="ghost"
        variant="destructive"
      >
        <Field id={`note-${id}`} label={t('note')}>
          <Textarea id={`note-${id}`} name="note" required />
        </Field>
        {lessons.map((l) => (
          <Field key={l.id} id={`entry-${l.id}`} label={t('entryNote', { lesson: l.label })}>
            <Textarea id={`entry-${l.id}`} name={`entry:${l.id}`} rows={2} className="min-h-12" />
          </Field>
        ))}
      </ConfirmDialog>
    </div>
  );
}
