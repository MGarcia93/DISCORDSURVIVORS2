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

test('dev campaign map preview lets panels be dragged and exports the updated coordinates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dev/campaign-map.html');
  const readNode = (selector: string) => page.locator(selector).evaluate((element) => {
    const item = element.closest<HTMLElement>('.map-node-item')!;
    return { left: Number.parseFloat(item.style.left), top: Number.parseFloat(item.style.top) };
  });
  const before = await readNode('button[data-node-id="c3.s2.step2"]');
  const box = (await page.locator('button[data-node-id="c3.s2.step2"]').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2 - 24, { steps: 4 });
  await page.mouse.up();
  const after = await readNode('button[data-node-id="c3.s2.step2"]');
  expect(after.left).toBeGreaterThan(before.left + 1);
  expect(after.top).toBeLessThan(before.top - 1);
  const json = await page.getByTestId('preview-json').inputValue();
  const parsed = JSON.parse(json) as { maps: { 'c3.s2': { pointsByCount: Record<string, { x: number; y: number }[]> } } };
  const points = parsed.maps['c3.s2'].pointsByCount['8']!;
  expect(points).toHaveLength(8);
  expect(points[1]!.x * 100).toBeCloseTo(after.left, 1);
  expect(points[1]!.y * 100).toBeCloseTo(after.top, 1);
  expect(await page.getByTestId('preview-json-hint').innerText()).toContain('c3.s2');
  await expect(page.getByTestId('campaign-map')).toHaveAttribute('data-level', 'stage');
  await page.getByTestId('preview-reset').click();
  const restored = await readNode('button[data-node-id="c3.s2.step2"]');
  expect(restored.left).toBeCloseTo(before.left, 3);
  expect(restored.top).toBeCloseTo(before.top, 3);
  expect(errors).toEqual([]);
});

test('dev campaign map preview multi-selects panels and moves them together', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/dev/campaign-map.html');
  const selector2 = 'button[data-node-id="c3.s2.step2"]';
  const selector3 = 'button[data-node-id="c3.s2.step3"]';
  const selector1 = 'button[data-node-id="c3.s2.step1"]';
  const readNode = (selector: string) => page.locator(selector).evaluate((element) => {
    const item = element.closest<HTMLElement>('.map-node-item')!;
    return { left: Number.parseFloat(item.style.left), top: Number.parseFloat(item.style.top),
      selected: item.dataset.selected === 'true' };
  });
  const clickNode = async (selector: string, shift = false): Promise<void> => {
    const box = (await page.locator(selector).boundingBox())!;
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (shift) await page.keyboard.up('Shift');
  };
  await clickNode(selector2, true);
  await clickNode(selector3, true);
  expect((await readNode(selector2)).selected).toBe(true);
  expect((await readNode(selector3)).selected).toBe(true);
  const before2 = await readNode(selector2);
  const before3 = await readNode(selector3);
  const box = (await page.locator(selector2).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2 - 20, { steps: 4 });
  await page.mouse.up();
  const after2 = await readNode(selector2);
  const after3 = await readNode(selector3);
  expect(after2.left).toBeGreaterThan(before2.left + 1);
  expect(after2.top).toBeLessThan(before2.top - 1);
  expect(after3.left - before3.left).toBeCloseTo(after2.left - before2.left, 2);
  expect(after3.top - before3.top).toBeCloseTo(after2.top - before2.top, 2);
  const json = await page.getByTestId('preview-json').inputValue();
  const points = (JSON.parse(json) as { maps: { 'c3.s2': { pointsByCount: Record<string, { x: number; y: number }[]> } } })
    .maps['c3.s2'].pointsByCount['8']!;
  expect(points[1]!.x * 100).toBeCloseTo(after2.left, 1);
  expect(points[2]!.x * 100).toBeCloseTo(after3.left, 1);
  // Plain clicks add to the selection now; clicking a selected panel removes it and empty space clears.
  await clickNode(selector1);
  expect((await readNode(selector1)).selected).toBe(true);
  expect((await readNode(selector2)).selected).toBe(true);
  expect((await readNode(selector3)).selected).toBe(true);
  await expect(page.getByTestId('preview-status')).toContainText('3 panel');
  const chartBox = (await page.locator('.map-chart').boundingBox())!;
  await page.mouse.click(chartBox.x + 12, chartBox.y + 12);
  expect((await readNode(selector1)).selected).toBe(false);
  expect((await readNode(selector2)).selected).toBe(false);
  await clickNode(selector1);
  expect((await readNode(selector1)).selected).toBe(true);
  expect((await readNode(selector2)).selected).toBe(false);
  await expect(page.getByTestId('preview-status')).toContainText('1 panel');
  expect(errors).toEqual([]);
});
