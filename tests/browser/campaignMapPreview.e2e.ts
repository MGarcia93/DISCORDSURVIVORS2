import { expect, test } from '@playwright/test';

test('dev campaign map preview opens the C3 fork and switches world, chapter and stage backgrounds', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dev/campaign-map.html');
  const map = page.getByTestId('campaign-map');
  await expect(map).toHaveAttribute('data-level', 'stage');
  await expect(page.getByTestId('map-stage')).toContainText('Stage 2 of 5');
  const nodes = page.getByTestId('map-nodes').getByRole('button');
  await expect(nodes).toHaveCount(8);
  await expect(nodes.nth(7)).toContainText('Rest');
  await expect(page.getByTestId('map-step')).toHaveText('Step 7 of 8');
  await expect(page.getByTestId('map-landscape')).toHaveAttribute('data-background', 'c3.s2');
  await expect(page.locator('button[data-node-id="c3.s3a.step1"], button[data-node-id="c3.s3b.step1"]')).toHaveCount(0);
  await expect(page.locator('button[data-node-id="story.gap.c3.stage3"]')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('campaign-map-preview-c3-fork.png') });

  await page.getByTestId('preview-level').selectOption('overview');
  await expect(map).toHaveAttribute('data-level', 'overview');
  await expect(page.getByTestId('map-landscape')).toHaveAttribute('data-background', 'c3');
  await expect(page.locator('[data-stage-id="c3.s3a"]')).toContainText('Stage 3A');
  await expect(page.locator('[data-stage-id="c3.s3b"]')).toContainText('Stage 3B');

  await page.getByTestId('preview-level').selectOption('world');
  await expect(map).toHaveAttribute('data-level', 'world');
  await expect(page.getByTestId('map-landscape')).toHaveAttribute('data-background', 'global');
  await expect(page.locator('button[data-chapter-id]')).toHaveCount(4);
  await expect(page.getByTestId('map-enter-chapter')).toHaveAttribute('data-chapter-id', 'c3');
  await page.screenshot({ path: testInfo.outputPath('campaign-map-preview-world.png') });
  await page.getByTestId('map-enter-chapter').click();
  await expect(map).toHaveAttribute('data-level', 'overview');

  await page.getByTestId('preview-chapter').selectOption('c4');
  await expect(page.getByTestId('map-landscape')).toHaveAttribute('data-background', 'c4');
  await expect(page.getByTestId('map-chapter')).toContainText('Capítulo 4');
  await page.setViewportSize({ width: 1500, height: 620 });
  await expect.poll(() => page.evaluate(() => {
    const scroll = document.querySelector<HTMLElement>('.map-scroll');
    const chart = document.querySelector<HTMLElement>('.map-chart[data-points="true"]');
    return scroll && chart ? Math.round(Math.abs(chart.getBoundingClientRect().width - scroll.clientWidth)) : 999;
  })).toBeLessThanOrEqual(2);
  expect(errors).toEqual([]);
});
