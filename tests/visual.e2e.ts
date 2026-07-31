import { expect, test } from '@playwright/test';
const themes = ['orbital', 'mecha', 'crystal', 'dream'] as const;
for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  for (const theme of themes) test(`${viewport.name} ${theme} game stage`, async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/');
    await page.getByLabel('Theme').selectOption(theme);
    await page.getByRole('button', { name: 'Start game' }).click();
    await page.getByRole('button', { name: 'Draw next' }).click();
    await expect(page.locator('[aria-label="Bingo board"]')).toBeVisible();
    const fullscreenButton = page.getByRole('button', { name: 'Fullscreen' });
    await expect(fullscreenButton).toHaveCSS('background-color', 'rgb(16, 27, 34)');
    await expect(fullscreenButton).toHaveCSS('color', 'rgb(248, 251, 252)');
    await expect(fullscreenButton).toHaveCSS('border-top-color', 'rgb(248, 251, 252)');
    const fullscreenBox = await fullscreenButton.boundingBox();
    expect(fullscreenBox?.width).toBeGreaterThanOrEqual(44);
    expect(fullscreenBox?.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByText('Drawn').locator('..').locator('div')).toHaveCSS('font-weight', '900');
    expect(await page.getByText('Drawn').locator('..').locator('div').evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))).toBeGreaterThanOrEqual(23);
    await expect(page.getByText('Drawn').locator('..')).toHaveCSS('background-color', 'rgb(16, 27, 34)');
    await expect(page.getByText('Drawn')).toHaveCSS('color', 'rgb(248, 251, 252)');
    await expect(page.getByText('Drawn').locator('..').locator('div')).toHaveCSS('color', 'rgb(255, 209, 138)');
    expect(await page.locator('html').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    if (viewport.name === 'mobile') {
      const boxes = await page.locator('header > *').evaluateAll((elements) => elements.map((element) => {
        const box = element.getBoundingClientRect();
        return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      }));
      expect(boxes.every((box, index) => boxes.slice(index + 1).every((other) => box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top))).toBe(true);
    }
    expect(consoleErrors).toEqual([]);
    await page.screenshot({ path: `test-results/visual/${viewport.name}-${theme === 'orbital' ? 'orbital-command' : theme === 'mecha' ? 'mecha-circuit' : theme === 'crystal' ? 'crystal-garden' : 'dream-atelier'}.png`, fullPage: true });
  });
}

for (const viewport of [{ name: 'desktop', width: 1440, height: 900 }, { name: 'mobile', width: 390, height: 844 }]) {
  for (const theme of themes) test(`${viewport.name} ${theme} drawn history keeps the latest five letters readable`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.goto('/');
    await page.getByLabel('Theme').selectOption(theme);
    await page.getByRole('button', { name: 'Start game' }).click();

    for (let draw = 0; draw < 8; draw += 1) await page.getByRole('button', { name: 'Draw next' }).click();

    const historyPanel = page.getByText('Drawn').locator('..');
    const historyLetters = historyPanel.locator('div');
    await expect.poll(async () => (await historyLetters.innerText()).split(' / ').length).toBe(5);
    const layout = await historyPanel.evaluate((panel) => {
      const content = panel.querySelector('div');
      if (!content) throw new Error('Drawn history content is missing');
      const panelBox = panel.getBoundingClientRect();
      const contentBox = content.getBoundingClientRect();
      const style = getComputedStyle(content);
      return {
        contentFitsPanel: contentBox.left >= panelBox.left && contentBox.right <= panelBox.right,
        hasNoHorizontalOverflow: panel.scrollWidth <= panel.clientWidth,
        hasNoVerticalOverflow: panel.scrollHeight <= panel.clientHeight,
        color: style.color,
        fontSize: Number.parseFloat(style.fontSize),
        lineHeight: Number.parseFloat(style.lineHeight),
      };
    });
    expect(layout.contentFitsPanel).toBe(true);
    expect(layout.hasNoHorizontalOverflow).toBe(true);
    expect(layout.hasNoVerticalOverflow).toBe(true);
    expect(layout.color).toBe('rgb(255, 209, 138)');
    expect(layout.fontSize).toBeGreaterThanOrEqual(23);
    expect(layout.lineHeight).toBeGreaterThan(layout.fontSize);
    expect(await page.locator('html').evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/history-${viewport.name}-${theme}.png`, fullPage: true });
  });
}

for (const theme of themes) test(`bingo overlay stays readable in ${theme} on mobile`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByLabel('Theme').selectOption(theme);
  await page.getByLabel('Board size').selectOption('3');
  await page.getByRole('button', { name: 'Start game' }).click();
  const board = page.locator('[aria-label="Bingo board"] button');
  const targetLetters = await board.evaluateAll((cells) => cells.slice(0, 3).map((cell) => cell.textContent));

  for (let attempt = 0; attempt < 26; attempt += 1) {
    const current = await page.locator('aside strong').innerText();
    const targetIndex = targetLetters.findIndex((letter) => letter === current);
    if (targetIndex >= 0) await board.nth(targetIndex).click();
    const cinematic = page.locator('[data-bingo-cinematic]');
    if (await cinematic.count()) {
      await expect(cinematic).toHaveAttribute('data-phase', 'reveal');
      await cinematic.click();
      break;
    }
    await page.getByRole('button', { name: 'Draw next' }).click();
  }

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading')).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(dialog.getByRole('button', { name: 'Continue game' })).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(dialog.getByRole('button', { name: 'Play again' })).toHaveCSS('color', 'rgb(7, 20, 26)');
});
