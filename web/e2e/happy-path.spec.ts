import { expect, test } from '@playwright/test';
import { login, MATH_CLASS, monthKey, USERS, wibLocal } from './helpers';

/**
 * The README's quick tour on the base seed: enroll → full class → pay → schedule → backfill a
 * lesson → entry → submit → preview and approve → the tutor sees the earning and the student
 * sees the logbook, then the language switches.
 */
test('enroll, pay, teach, log, approve, earn and read', async ({ page }) => {
  for (const student of [USERS.citra, USERS.dimas]) {
    await login(page, student);
    await page.goto('/student/catalog');
    await page.getByRole('button', { name: 'Enroll' }).click();
    await expect(page.getByRole('dialog')).toContainText('Rp1.800.000');
    await page.getByRole('button', { name: 'Enroll and get invoice' }).click();
    await expect(page).toHaveURL(/\/student\/invoices/);
    await expect(page.getByText('Rp1.800.000').first()).toBeVisible();
  }

  await login(page, USERS.eka);
  await page.goto('/student/catalog');
  await expect(page.getByText('This class is full.')).toBeVisible();

  await login(page, USERS.admin);
  await page.goto('/admin/invoices?filter=unpaid');
  await page
    .getByRole('row', { name: /Dimas Saputra/ })
    .getByRole('button', { name: 'Mark as paid' })
    .click();
  const pay = page.getByRole('dialog');
  await expect(pay).toContainText('12 hours are added');
  await pay.getByLabel('Reference').fill('BCA 778899');
  await pay.getByRole('button', { name: 'Mark as paid' }).click();
  await expect(page.getByText('Invoice marked as paid.')).toBeVisible();

  await login(page, USERS.dimas);
  await page.goto('/student');
  await expect(page.getByText('Math Olympiad — Group A')).toBeVisible();
  await expect(page.getByText('12 of 12 h left')).toBeVisible();

  await login(page, USERS.ayu);
  // Pick the class and the day on its calendar, then a start time and a length.
  await page.goto(`/tutor/schedule/new?class=${MATH_CLASS}&day=${wibLocal(-1, 10, '14:00').slice(0, 10)}`);
  await page.getByLabel('Start time').fill('14:00');
  await page.getByLabel('Length').selectOption('90');
  await page.getByRole('button', { name: 'Add lesson' }).click();
  await expect(page.getByText('Lesson added.')).toBeVisible();
  await expect(page.getByText('14:00–15:30 WIB').first()).toBeVisible();

  await page.goto(`/tutor/logbooks/${MATH_CLASS}/${monthKey(-1)}`);
  await page.getByLabel('Topic').fill('Divisibility and primes');
  await page.getByLabel('Activities').fill('Sieve of Eratosthenes in pairs, then two olympiad problems.');
  await page.getByLabel('Tutor observation').fill('The group kept pace; proofs need practice.');
  await page.getByLabel('Next steps').fill('Modular arithmetic next week.');
  await page.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.getByText('Entry saved.')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Submit for approval' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Submit for approval' }).click();
  await expect(page.getByText('Logbook submitted.')).toBeVisible();

  await login(page, USERS.admin);
  await page.goto('/admin/logbooks?status=submitted');
  await page.getByRole('link', { name: 'Math Olympiad — Group A' }).click();
  await expect(page.getByRole('row', { name: /Total/ })).toContainText('Rp150.000');
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('dialog')).toContainText('Rp150.000');
  await page.getByRole('dialog').getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('Logbook approved.')).toBeVisible();

  await login(page, USERS.ayu);
  await page.goto(`/tutor/earnings?month=${monthKey(-1)}`);
  await expect(page.getByRole('row', { name: /Approved/ })).toContainText('Rp150.000');

  await login(page, USERS.dimas);
  await page.goto(`/student/classes/${MATH_CLASS}`);
  await page
    .getByRole('main')
    .getByRole('link')
    .filter({ hasText: monthKey(-1).slice(0, 4) })
    .first()
    .click();
  await expect(page.getByText('Divisibility and primes')).toBeVisible();

  await page.getByRole('button', { name: 'ID', exact: true }).click();
  await expect(page.getByText('Kegiatan')).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByText('Activities')).toBeVisible();
});
