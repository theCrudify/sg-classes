import { test } from '@playwright/test';
import { login, MATH_CLASS, USERS } from './helpers';

/** Each role's main pages at 375px and 1280px, in English and Indonesian (C6). Runs after the happy path. */
const PAGES: Record<string, [string, string][]> = {
  [USERS.dimas]: [
    ['student-home', '/student'],
    ['student-catalog', '/student/catalog'],
    ['student-invoices', '/student/invoices'],
    ['student-class', `/student/classes/${MATH_CLASS}`],
  ],
  [USERS.ayu]: [
    ['tutor-home', '/tutor'],
    ['tutor-schedule', '/tutor/schedule'],
    ['tutor-earnings', '/tutor/earnings'],
  ],
  [USERS.admin]: [
    ['admin-dashboard', '/admin'],
    ['admin-classes', '/admin/classes'],
    ['admin-class', `/admin/classes/${MATH_CLASS}`],
    ['admin-invoices', '/admin/invoices?filter=all'],
    ['admin-logbooks', '/admin/logbooks?status=approved'],
    ['admin-students', '/admin/students'],
    ['admin-settings', '/admin/settings'],
    ['admin-reports', '/admin/reports'],
    ['admin-costs', '/admin/costs'],
    ['admin-payouts', '/admin/payouts'],
    ['admin-refunds', '/admin/refunds'],
    ['admin-users', '/admin/users'],
  ],
};

for (const [email, pages] of Object.entries(PAGES)) {
  test(`screenshots for ${email}`, async ({ page }) => {
    await login(page, email);
    for (const lang of ['EN', 'ID'] as const) {
      await page.goto(pages[0]![1]);
      await page.getByRole('button', { name: lang, exact: true }).click();
      await page.waitForLoadState('networkidle');
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const [name, url] of pages) {
          await page.goto(url);
          await page.waitForLoadState('networkidle');
          await page.screenshot({
            path: `e2e/screenshots/${name}-${width}-${lang.toLowerCase()}.png`,
            fullPage: true,
          });
        }
      }
    }
    await page.getByRole('button', { name: 'EN', exact: true }).click();
  });
}
