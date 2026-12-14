import { expect, test } from '@playwright/test';

test('/resume renders all CV sections and links', async ({ page }) => {
  await page.goto('/resume');
  await expect(page.getByRole('heading', { name: 'Mohit Jignesh Madhu' })).toBeVisible();
  await expect(page.getByText('+91 9316012928')).toBeVisible();
  await expect(page.getByText('MockBack')).toBeVisible();
  await expect(page.getByText('1,650')).toBeVisible();

  const headings = await page.locator('h2').allTextContents();
  expect(headings.slice(0, 8)).toEqual([
    'Career Objective',
    'Education',
    'Experience',
    'Projects',
    'Publications',
    'Achievements & Certifications',
    'Positions of Responsibility',
    'Technical Skills',
  ]);
  expect(headings[8]).toMatch(/^GitHub Activity \(\d+ contributions in the last year\)$/);
});

test('/ renders loader, title screen, dive, HUD and fast travel without errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible({ timeout: 10000 });
  await expect(page.getByRole('button', { name: 'START WALKING' })).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'START WALKING' }).click();

  await expect(page.getByRole('link', { name: 'Résumé' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Sound off|Sound on/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zones' })).toBeVisible();
  await expect(page.locator('.hud-zone-label')).toHaveText('Hello Street', { timeout: 10000 });

  // Test Zones drawer fast-travel navigation
  await page.getByRole('button', { name: 'Zones' }).click();
  await expect(page.getByRole('complementary', { name: 'Zones navigation' })).toBeVisible();
  await page.getByRole('button', { name: /2\. Campus Quad/ }).click();
  await expect(page.locator('.hud-zone-label')).toHaveText('Campus Quad', { timeout: 10000 });

  // Test keyboard End fast-travel to Zone 12 Lighthouse Point, then Home back to Zone 1
  await page.keyboard.press('End');
  await expect(page.locator('.hud-zone-label')).toHaveText('Lighthouse Point', { timeout: 10000 });
  await page.keyboard.press('Home');
  await expect(page.locator('.hud-zone-label')).toHaveText('Hello Street', { timeout: 10000 });
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowDown');

  expect(errors).toEqual([]);
});

test('/dev/zone loads zone editor and read-stop legibility check', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  await page.goto('/dev/zone?z=1');
  await expect(page.getByText('Zone Editor (dev)')).toBeVisible();
  await expect(page.getByText(/Sign cap height @1280×720:/)).toBeVisible();
  expect(errors).toEqual([]);
});
