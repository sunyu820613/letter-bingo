import { expect, test } from '@playwright/test';
test('welcome settings and a 3x3 game work', async ({ page }) => { await page.goto('/'); await expect(page.getByText('A small stage for big sounds.')).toBeVisible(); await page.getByLabel('Language').selectOption('zh'); await expect(page.getByText('\u8ba9\u6bcf\u4e2a\u5b57\u6bcd\u90fd\u6709\u821e\u53f0\u3002')).toBeVisible(); await page.getByLabel('\u68cb\u76d8\u5c3a\u5bf8').selectOption('3'); await page.getByRole('button', { name: '\u5f00\u59cb\u6e38\u620f' }).click(); await expect(page.locator('button[aria-pressed]')).toHaveCount(9); await page.getByRole('button', { name: '\u62bd\u53d6\u4e0b\u4e00\u4e2a' }).click(); });

test('Chinese and Japanese controls and ARIA labels are fully localized', async ({ page }) => {
  await page.goto('/');
  const language = page.locator('select').first();
  for (const locale of ['zh', 'ja']) {
    await language.selectOption(locale);
    const labels = await page.locator('[aria-label]').evaluateAll((elements) => elements.map((element) => element.getAttribute('aria-label') ?? ''));
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.every((label) => !/[A-Za-z]/.test(label))).toBe(true);
    await page.locator('button').last().click();
    const gameLabels = await page.locator('[aria-label]').evaluateAll((elements) => elements.map((element) => element.getAttribute('aria-label') ?? ''));
    expect(gameLabels.every((label) => !/[A-Za-z]/.test(label))).toBe(true);
    await page.locator('header button').first().click();
  }
});
