'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { formatRupiah } from '@/lib/format/money';
import { ProfitTable } from './ProfitTable';
import { Callout } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { FormError, SubmitButton } from '@/components/ui/FormBits';
import { useToast } from '@/components/ui/Toast';
import type { ActionError, ActionResult } from '@/lib/api/errors';
import { createClassAction, previewClassChangeAction, updateClassAction } from '../classes.actions';
import type { AdminClass, ChangeImpact, Tutor } from '../classes.service';

interface Values {
  name: string;
  description: string;
  tutorId: string;
  capacity: number;
  packageHours: number;
  studentRate: number;
  tutorRate: number;
}

/**
 * Class form with live unit economics and the I3 break-even guard. On edit, saving first shows
 * the change-impact dialog from preview-change (D2).
 */
export function ClassForm({
  tutors,
  initial,
  defaultPackageHours,
}: {
  tutors: Tutor[];
  initial?: AdminClass;
  defaultPackageHours: number;
}) {
  const t = useTranslations('admin.classForm');
  const tv = useTranslations('validation');
  const toast = useToast();
  const [v, setV] = useState<Values>({
    name: initial?.name ?? '',
    description: initial?.description ?? '',
    tutorId: initial?.tutorId ?? tutors[0]?.id ?? '',
    capacity: initial?.capacity ?? 4,
    packageHours: initial?.packageHours ?? defaultPackageHours,
    studentRate: initial?.studentRate ?? 150000,
    tutorRate: initial?.tutorRate ?? 100000,
  });
  const router = useRouter();
  const [createState, createAction] = useActionState(createClassAction, null);
  useEffect(() => {
    if (createState?.ok) {
      const id = createState.data!.id;
      toast(t('created'), 'success', { onClose: () => router.push(`/admin/classes/${id}`) });
    }
  }, [createState, toast, t, router]);
  const [impact, setImpact] = useState<ChangeImpact | null>(null);
  const [editError, setEditError] = useState<ActionError | undefined>();
  const [pending, start] = useTransition();
  const [form, setForm] = useState<FormData | null>(null);

  const revenueFull = v.capacity * v.studentRate;
  const unprofitable = revenueFull <= v.tutorRate;
  // Editing shows the table only as a preview of a change; the page above shows the current one.
  const economicsChanged =
    !initial ||
    v.capacity !== initial.capacity ||
    v.packageHours !== initial.packageHours ||
    v.studentRate !== initial.studentRate ||
    v.tutorRate !== initial.tutorRate;
  const error = initial ? editError : createState && !createState.ok ? createState.error : undefined;
  const fe = (name: string) => error?.fieldErrors?.[name]?.map((k) => (tv.has(k) ? tv(k) : k));
  const set =
    (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setV((old) => ({
        ...old,
        [k]: ['name', 'description', 'tutorId'].includes(k) ? e.target.value : Number(e.target.value),
      }));

  function review(data: FormData) {
    setForm(data);
    start(async () => {
      const r: ActionResult<ChangeImpact> = await previewClassChangeAction(initial!.id, data);
      if (r.ok) {
        setEditError(undefined);
        setImpact(r.data!);
      } else setEditError(r.error);
    });
  }

  function save() {
    if (!form) return;
    start(async () => {
      const r = await updateClassAction(initial!.id, form);
      setImpact(null);
      if (r.ok) toast(t('saved'), 'success', { onClose: () => router.push(`/admin/classes/${initial!.id}`) });
      else setEditError(r.error);
    });
  }

  return (
    <form action={initial ? review : createAction} className="flex flex-col gap-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label={t('name')} errors={fe('name')}>
          <Input id="name" name="name" value={v.name} onChange={set('name')} required />
        </Field>
        <Field id="tutorId" label={t('tutor')} errors={fe('tutorId')}>
          <Select id="tutorId" name="tutorId" value={v.tutorId} onChange={set('tutorId')}>
            {tutors.map((tu) => (
              <option key={tu.id} value={tu.id}>
                {tu.fullName}
              </option>
            ))}
          </Select>
        </Field>
        <Field id="capacity" label={t('capacity')} hint={t('capacityHint')} errors={fe('capacity')}>
          <Input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            value={v.capacity}
            onChange={set('capacity')}
          />
        </Field>
        <Field
          id="packageHours"
          label={t('packageHours')}
          hint={t('packageHoursHint', { price: formatRupiah((v.packageHours || 0) * (v.studentRate || 0)) })}
          errors={fe('packageHours')}
        >
          <Input
            id="packageHours"
            name="packageHours"
            type="number"
            min={1}
            value={v.packageHours}
            onChange={set('packageHours')}
          />
        </Field>
        <Field
          id="studentRate"
          label={t('studentRate')}
          hint={t('studentRateHint', { amount: formatRupiah(v.studentRate || 0) })}
          errors={fe('studentRate')}
        >
          <Input
            id="studentRate"
            name="studentRate"
            type="number"
            min={1}
            step={1000}
            value={v.studentRate}
            onChange={set('studentRate')}
          />
        </Field>
        <Field
          id="tutorRate"
          label={t('tutorRate')}
          hint={t('tutorRateHint', { amount: formatRupiah(v.tutorRate || 0) })}
          errors={fe('tutorRate')}
        >
          <Input
            id="tutorRate"
            name="tutorRate"
            type="number"
            min={1}
            step={1000}
            value={v.tutorRate}
            onChange={set('tutorRate')}
          />
        </Field>
      </div>
      <Field id="description" label={t('description')} errors={fe('description')}>
        <Textarea id="description" name="description" value={v.description} onChange={set('description')} />
      </Field>
      {economicsChanged && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">{initial ? t('simulationAfter') : t('simulation')}</p>
          <ProfitTable
            capacity={v.capacity}
            packageHours={v.packageHours}
            studentRate={v.studentRate}
            tutorRate={v.tutorRate}
            enrolled={initial?.seatsTaken}
          />
        </div>
      )}
      {unprofitable && <Callout tone="danger">{t('unprofitableWarning')}</Callout>}
      {unprofitable && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="confirmUnprofitable" className="h-4 w-4 accent-navy" />
          {t('confirmUnprofitable')}
        </label>
      )}
      {error && !error.fieldErrors && <FormError error={error} />}
      {error?.code === 'VALIDATION_FAILED' && fe('confirmUnprofitable') && <FormError error={error} />}
      <div>
        {initial ? (
          <Button type="submit" disabled={pending}>
            {t('review')}
          </Button>
        ) : (
          <SubmitButton>{t('create')}</SubmitButton>
        )}
      </div>

      <Dialog open={impact !== null} onClose={() => setImpact(null)} title={t('impactTitle')}>
        {impact && (
          <div className="flex flex-col gap-3 text-sm">
            {Object.keys(impact.changes).length === 0 ? (
              <p>{t('noChanges')}</p>
            ) : (
              <ul className="list-disc pl-5">
                {Object.entries(impact.changes).map(([k, c]) => (
                  <li key={k}>
                    {t(`fields.${k}` as 'fields.name')}: <span className="num">{String(c.from)}</span> →{' '}
                    <span className="num">{String(c.to)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p>{t('impactInvoices', { count: impact.issuedInvoicesUnchanged })}</p>
            {impact.futureLessonsRepriced > 0 && (
              <p>{t('impactRepriced', { count: impact.futureLessonsRepriced })}</p>
            )}
            {impact.futureLessonsReassigned > 0 && (
              <p>{t('impactReassigned', { count: impact.futureLessonsReassigned })}</p>
            )}
            {impact.blockers.map((b) => (
              <FormError
                key={b.code}
                error={{
                  code: b.code as ActionError['code'],
                  values: {
                    count:
                      (b.details.conflicts as unknown[] | undefined)?.length ??
                      Number(b.details.seatsTaken ?? 0),
                  },
                }}
              />
            ))}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setImpact(null)}>
                {t('keepEditing')}
              </Button>
              <Button onClick={save} disabled={pending || impact.blockers.length > 0}>
                {t('save')}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </form>
  );
}
