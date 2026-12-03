import { redirect } from 'next/navigation';
import { getMe } from '@/lib/api/session';

export default async function Home() {
  const me = await getMe();
  redirect(me ? `/${me.role}` : '/login');
}
