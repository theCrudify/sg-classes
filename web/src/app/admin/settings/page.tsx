import { getTranslations } from 'next-intl/server';
import { DateTimeWIB } from '@/components/ui/DateTimeWIB';
import { PageHeader } from '@/components/ui/States';
import { Table, Td, Th, Tr } from '@/components/ui/Table';
import { settingsService } from '@/features/settings/settings.service';
import { SettingRow } from './SettingRow';

/** Every tunable from A7.1 with its allowed range and who changed it last. */
export default async function AdminSettingsPage() {
  const t = await getTranslations('admin.settings');
  const items = await (await settingsService()).list();
  return (
    <>
      <PageHeader title={t('title')} description={t('subtitle')} />
      <Table caption={t('title')}>
        <thead>
          <tr>
            <Th>{t('setting')}</Th>
            <Th>{t('value')}</Th>
            <Th>{t('range')}</Th>
            <Th>{t('changed')}</Th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <Tr key={s.key}>
              <Td>
                <span className="block font-semibold">{s.description}</span>
                <code className="text-xs text-muted">{s.key}</code>
              </Td>
              <Td>
                <SettingRow
                  settingKey={s.key}
                  type={s.valueType}
                  value={s.value}
                  min={s.minValue}
                  max={s.maxValue}
                />
              </Td>
              <Td className="num text-xs">{s.minValue !== null ? `${s.minValue}–${s.maxValue}` : '—'}</Td>
              <Td className="text-xs">
                <span className="block font-medium">{s.updatedByName ?? '—'}</span>
                <span className="text-muted">
                  <DateTimeWIB iso={s.updatedAt} dateOnly />
                </span>
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
