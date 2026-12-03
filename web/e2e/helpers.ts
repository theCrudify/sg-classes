import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'StarGen#2026';
export const MATH_CLASS = '00000000-0000-4000-8000-000000001001';
export const USERS = {
  admin: 'admin@sg.test',
  ayu: 'tutor.ayu@sg.test',
  bima: 'tutor.bima@sg.test',
  citra: 'student.citra@sg.test',
  dimas: 'student.dimas@sg.test',
  eka: 'student.eka@sg.test',
} as const;

export async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

const WIB = 7 * 3_600_000;

/** YYYY-MM of the WIB month `offset` months from now. */
export function monthKey(offset: number): string {
  const now = new Date(Date.now() + WIB);
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
  return d.toISOString().slice(0, 7);
}

/** A datetime-local value (WIB wall clock) on day `day` of the month `offset` away. */
export function wibLocal(offset: number, day: number, time: string): string {
  return `${monthKey(offset)}-${String(day).padStart(2, '0')}T${time}`;
}
