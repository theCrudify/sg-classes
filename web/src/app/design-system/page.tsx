import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Callout, Card, CardTitle } from '@/components/ui/Card';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { DateTimeInputWIB, Field, Input, Select, Textarea } from '@/components/ui/Field';
import { HoursBar } from '@/components/ui/HoursBar';
import { LanguageSwitcher } from '@/components/ui/LanguageSwitcher';
import { Money } from '@/components/ui/Money';
import { EmptyState, ErrorState, PageHeader, Skeleton, Stat } from '@/components/ui/States';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { getMe } from '@/lib/api/session';
import { DemoDialogs } from './DemoDialogs';

// Swatch classes are listed literally so Tailwind generates them.
const tokens = [
  ['navy', 'bg-navy'],
  ['gold', 'bg-gold'],
  ['surface', 'bg-surface'],
  ['cloud', 'bg-cloud'],
  ['muted', 'bg-muted'],
  ['success', 'bg-success'],
  ['danger', 'bg-danger'],
] as const;

/** The live answer to "how the design system is organised": every token and primitive in its states. */
export default async function DesignSystemPage() {
  if (!(await getMe())) redirect('/login');
  const t = await getTranslations('designSystem');
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6">
      <PageHeader title={t('title')} action={<LanguageSwitcher />} />
      <Card>
        <CardTitle>{t('tokens')}</CardTitle>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {tokens.map(([name, cls]) => (
            <li key={name} className="flex items-center gap-3">
              <span className={`h-10 w-10 rounded-[var(--radius-card)] border border-cloud ${cls}`} />
              <span className="text-sm">
                <span className="block font-medium">{name}</span>
                <span className="num text-xs text-muted">--color-{name}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted">{t('typeScale')}</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-4">
          <span className="text-xs">12</span>
          <span className="text-sm">14</span>
          <span className="text-base">16</span>
          <span className="text-xl">20</span>
          <span className="text-2xl">24</span>
          <span className="text-[32px]">32</span>
        </div>
      </Card>
      <Card>
        <CardTitle>{t('buttons')}</CardTitle>
        <div className="flex flex-wrap gap-3">
          <Button>{t('primary')}</Button>
          <Button variant="accent">{t('accent')}</Button>
          <Button variant="ghost">{t('ghost')}</Button>
          <Button variant="destructive">{t('destructive')}</Button>
          <Button disabled>{t('disabled')}</Button>
          <Button size="sm">{t('small')}</Button>
        </div>
      </Card>
      <Card>
        <CardTitle>{t('badges')}</CardTitle>
        <div className="flex flex-wrap gap-2">
          {(['neutral', 'accent', 'success', 'danger', 'muted'] as Tone[]).map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
          <StatusBadge group="invoice_statuses" code="unpaid" />
          <StatusBadge group="invoice_statuses" code="paid" />
          <StatusBadge group="invoice_statuses" code="void" />
          <StatusBadge group="logbook_statuses" code="submitted" />
          <StatusBadge group="logbook_statuses" code="changes_requested" />
          <StatusBadge group="logbook_statuses" code="approved" />
        </div>
      </Card>
      <Card>
        <CardTitle>{t('data')}</CardTitle>
        <div className="grid gap-4 sm:grid-cols-3">
          <Stat label={t('stat')} value={<Money amount={1800000} />} />
          <Stat
            label={t('when')}
            value={
              <span className="text-sm">
                <DateTimeWIB iso="2026-12-03T07:00:00Z" endIso="2026-12-03T08:30:00Z" />
              </span>
            }
          />
          <HoursBar minutes={540} ofMinutes={720} low={false} label="9 / 12" />
          <HoursBar minutes={90} ofMinutes={720} low label="1.5 / 12" />
        </div>
        <div className="mt-4">
          <Table caption={t('table')}>
            <thead>
              <tr>
                <Th>{t('column')}</Th>
                <Th numeric>{t('amount')}</Th>
              </tr>
            </thead>
            <tbody>
              <Tr>
                <Td>Math Olympiad — Group A</Td>
                <Td numeric>
                  <Money amount={150000} />
                </Td>
              </Tr>
            </tbody>
          </Table>
        </div>
      </Card>
      <Card>
        <CardTitle>{t('forms')}</CardTitle>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ds-input" label={t('input')} hint={t('hint')}>
            <Input id="ds-input" placeholder="INV-2026-00001" />
          </Field>
          <Field id="ds-error" label={t('invalid')} errors={[t('errorText')]}>
            <Input id="ds-error" aria-invalid />
          </Field>
          <Field id="ds-select" label={t('select')}>
            <Select id="ds-select">
              <option>Bank transfer</option>
            </Select>
          </Field>
          <Field id="ds-when" label={t('when')}>
            <DateTimeInputWIB id="ds-when" />
          </Field>
          <Field id="ds-text" label={t('textarea')}>
            <Textarea id="ds-text" />
          </Field>
        </div>
      </Card>
      <Card>
        <CardTitle>{t('states')}</CardTitle>
        <div className="flex flex-col gap-4">
          <Callout>{t('callout')}</Callout>
          <EmptyState title={t('empty')} action={<Button size="sm">{t('primary')}</Button>} />
          <ErrorState
            title={t('error')}
            retry={
              <Button size="sm" variant="ghost">
                {t('retry')}
              </Button>
            }
          />
          <Skeleton className="h-10 w-full" />
          <DemoDialogs />
        </div>
      </Card>
    </main>
  );
}
