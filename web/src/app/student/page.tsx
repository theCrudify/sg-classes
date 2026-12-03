import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/ui/States';

export default async function Home() {
  const t = await getTranslations('nav');
  return <PageHeader title={t('home')} />;
}
