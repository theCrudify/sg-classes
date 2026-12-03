'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { notificationService } from './notifications.service';

export async function markReadAction(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  await (await notificationService()).markRead(id);
  revalidatePath('/', 'layout');
}
