import { getTranslations } from 'next-intl/server';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { PageHeader } from '@/components/ui/States';
import { DataTable } from '@/components/ui/DataTable';
import { settingsService } from '@/features/settings/settings.service';
import { SettingRow } from './SettingRow';

/** Every tunable from A7.1 with its allowed range and who changed it last. */
export default async function AdminSettingsPage() {
  const t = await getTranslations('admin.settings');
  const items = await (await settingsService()).list();
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <DataTable
        caption={t('title')}
        pageSize={25}
        columns={[
          { label: t('setting') },
          { label: t('value'), sortable: false },
          { label: t('range') },
          { label: t('changed') },
        ]}
        rows={items.map((s) => ({
          id: s.key,
          values: [
            `${s.description} ${s.key}`,
            null,
            s.minValue !== null ? `${s.minValue}–${s.maxValue}` : null,
            s.updatedAt,
          ],
          cells: [
            <span key="k">
              <span className="block font-semibold">{s.description}</span>
              <code className="text-xs text-muted">{s.key}</code>
            </span>,
            <SettingRow
              key="v"
              settingKey={s.key}
              type={s.valueType}
              value={s.value}
              min={s.minValue}
              max={s.maxValue}
            />,
            <span key="r" className="num text-xs">
              {s.minValue !== null ? `${s.minValue}–${s.maxValue}` : '—'}
            </span>,
            <span key="c" className="text-xs">
              <span className="block font-medium">{s.updatedByName ?? '—'}</span>
              <span className="text-muted">
                <DateTimeWIB iso={s.updatedAt} dateOnly />
              </span>
            </span>,
          ],
        }))}
      />
    </>
  );
}
