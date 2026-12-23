import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const mapPath = 'data/maps/c2/captains-alley.json';
const encounterPath = 'data/encounters/c2-campaign.json';
const mapOriginal = readFileSync(mapPath);
const encounterOriginal = readFileSync(encounterPath);

test.afterEach(() => {
  writeFileSync(mapPath, mapOriginal);
  writeFileSync(encounterPath, encounterOriginal);
});

const mapSource = JSON.parse(mapOriginal.toString('utf8')) as {
  imageMap: {
    reference: { width: number; height: number };
    diamond: { width: number; height: number };
    origin: { x: number; y: number };
    heightStep?: number;
  };
};

async function clickCell(page: Page, x: number, y: number, elevation: number): Promise<void> {
  const canvas = page.getByTestId('editor-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const dims = await canvas.evaluate((node) => {
    const element = node as HTMLCanvasElement;
    return { width: element.width, height: element.height };
  });
  const im = mapSource.imageMap;
  const baseScale = dims.width / im.reference.width;
  const rawX = (im.origin.x + (x - y) * im.diamond.width / 2) * baseScale;
  const rawY = (im.origin.y + (x + y) * im.diamond.height / 2 - elevation * (im.heightStep ?? 0)) * baseScale;
  // The canvas keeps a fixed viewport; the map is fitted (contain) inside it like the battle view.
  const fit = Math.min(box.width / dims.width, box.height / dims.height);
  const offsetX = (box.width - dims.width * fit) / 2;
  const offsetY = (box.height - dims.height * fit) / 2;
  await page.mouse.click(box.x + offsetX + rawX * fit, box.y + offsetY + rawY * fit);
}

test('map editor edits panels and characters and saves the JSON files', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/dev/');
  await expect(page.getByRole('link', { name: 'Map editor', exact: true })).toBeVisible();
  await page.goto('/dev/maps.html?world=c2.captains-alley&encounter=c2-s2-cells');
  const editorLink = page.getByTestId('open-map-editor');
  await expect(editorLink).toHaveAttribute('href', /\/dev\/map-editor\.html\?world=c2\.captains-alley&encounter=c2-s2-cells/);
  await page.goto('/dev/map-editor.html?world=c2.captains-alley&encounter=c2-s2-cells');
  await expect(page.getByTestId('editor-canvas')).toBeVisible();
  await expect(page.getByTestId('editor-units').locator('li')).toHaveCount(7);
  await expect(page.getByTestId('editor-errors')).toContainText('No validation errors');
  await expect(page.getByTestId('editor-save')).toBeDisabled();

  // Select two panels (click + Shift+click), set both to elevation 1; the unit on (10,14) follows.
  await clickCell(page, 10, 14, 0);
  await expect(page.getByTestId('editor-selection')).toContainText('Selected 1 panel(s)');
  await page.keyboard.down('Shift');
  await clickCell(page, 11, 14, 0);
  await page.keyboard.up('Shift');
  await expect(page.getByTestId('editor-selection')).toContainText('Selected 2 panel(s)');
  await page.getByTestId('editor-elevation').fill('1');
  await page.getByTestId('editor-apply-elevation').click();
  await expect(page.getByTestId('editor-units').locator('[data-unit-id="enemy-1"]')).toContainText('z1');

  // Add a panel at (0,0) z1, move it to (1,0), then remove it.
  await page.getByTestId('editor-elevation').fill('1');
  await page.getByTestId('editor-mode-add').click();
  await clickCell(page, 0, 0, 0);
  await expect(page.getByTestId('editor-status')).toContainText('Added road panel at (0,0) z1');
  await page.getByTestId('editor-mode-select').click();
  await clickCell(page, 0, 0, 1);
  await expect(page.getByTestId('editor-selection')).toContainText('(0,0)');
  await page.getByTestId('editor-mode-move').click();
  await clickCell(page, 1, 0, 0);
  await expect(page.getByTestId('editor-status')).toContainText('Moved 1 panel(s)');
  await expect(page.getByTestId('editor-selection')).toContainText('(1,0)');
  await page.getByTestId('editor-remove-panels').click();
  await expect(page.getByTestId('editor-status')).toContainText('Removed 1 panel(s)');

  // Add an enemy on a free panel, move it, and remove the old enemy-3.
  await page.getByTestId('editor-unit-actor').selectOption('redbrand');
  await expect(page.getByTestId('editor-unit-side')).toHaveValue('enemy');
  await page.getByTestId('editor-add-unit').click();
  await clickCell(page, 12, 15, 0);
  const added = page.getByTestId('editor-units').locator('[data-unit-id="enemy-4"]');
  await expect(added).toContainText('enemy · (12,15) · z0');
  await added.locator('[data-action="move-unit"]').click();
  await clickCell(page, 13, 15, 0);
  await expect(added).toContainText('enemy · (13,15) · z0');
  await page.getByTestId('editor-units').locator('[data-unit-id="enemy-3"] [data-action="remove-unit"]').click();
  await expect(page.getByTestId('editor-units').locator('li')).toHaveCount(7);
  await expect(page.getByTestId('editor-units').locator('[data-unit-id="enemy-3"]')).toHaveCount(0);
  await expect(page.getByTestId('editor-errors')).toContainText('No validation errors');

  // Move the whole panel grid (all panels + characters) to align it over the painting.
  const gridX = page.getByTestId('editor-grid-x');
  const gridY = page.getByTestId('editor-grid-y');
  const initialOriginX = Number(await gridX.inputValue());
  const initialOriginY = Number(await gridY.inputValue());
  const movedOriginX = initialOriginX + 1.25;
  const movedOriginY = initialOriginY - 0.5;
  await gridX.fill(String(movedOriginX));
  await gridY.fill(String(movedOriginY));
  await page.getByTestId('editor-apply-grid').click();
  await expect(page.getByTestId('editor-status')).toContainText(`Set whole grid origin to (${movedOriginX}, ${movedOriginY})`);
  await expect(page.getByTestId('editor-dirty')).toContainText(mapPath);
  await expect(page.getByTestId('editor-dirty')).toContainText(encounterPath);
  await expect(page.getByTestId('editor-save')).toBeEnabled();

  const responsePromise = page.waitForResponse((response) =>
    response.url().includes('/__dev/map-editor/save') && response.request().method() === 'POST');
  await page.getByTestId('editor-save').click();
  const response = await responsePromise;
  expect(response.ok()).toBe(true);
  await expect(page.getByTestId('editor-flash')).toContainText(`Saved ${mapPath}, ${encounterPath}`);
  await expect(page.getByTestId('editor-units').locator('[data-unit-id="enemy-4"]')).toContainText('(13,15)');
  await expect(page.getByTestId('editor-grid-x')).toHaveValue(String(movedOriginX));
  await expect(page.getByTestId('editor-grid-y')).toHaveValue(String(movedOriginY));

  const savedMap = JSON.parse(readFileSync(mapPath, 'utf8')) as {
    rows: string[];
    legend: Record<string, { material: string; elevation: number; blocked: boolean }>;
    imageMap: { origin: { x: number; y: number } };
  };
  expect(savedMap.imageMap.origin).toEqual({ x: movedOriginX, y: movedOriginY });
  const cell = (x: number, y: number) => savedMap.legend[savedMap.rows[y]![x]!]!;
  expect(cell(10, 14).elevation).toBe(1);
  expect(cell(11, 14).elevation).toBe(1);
  expect(cell(0, 0).material).toBe('void');
  expect(cell(1, 0).material).toBe('void');
  const savedEncounters = JSON.parse(readFileSync(encounterPath, 'utf8')) as {
    id: string;
    combatants: { id: string; side: string; position: number; cell: { x: number; y: number }; elevation: number }[];
  }[];
  expect(savedEncounters.map((entry) => entry.id)).toHaveLength(13);
  const encounter = savedEncounters.find((entry) => entry.id === 'c2-s2-cells')!;
  expect(encounter.combatants.find((unit) => unit.id === 'enemy-3')).toBeUndefined();
  expect(encounter.combatants.find((unit) => unit.id === 'enemy-1')).toMatchObject({
    cell: { x: 10, y: 14 }, elevation: 1,
  });
  expect(encounter.combatants.find((unit) => unit.id === 'enemy-4')).toMatchObject({
    side: 'enemy', position: 3, cell: { x: 13, y: 15 }, elevation: 0,
  });
  expect(errors).toEqual([]);
});

test('map editor fills the whole grid with z0 panels and undo restores the map', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/dev/map-editor.html?world=c2.captains-alley&encounter=c2-s2-cells');
  await expect(page.getByTestId('editor-canvas')).toBeVisible();
  await page.getByTestId('editor-panel-material').selectOption('stone');
  await page.getByTestId('editor-fill-all').click();
  await expect(page.getByTestId('editor-status')).toContainText('Filled whole grid with stone panels at z0');
  await expect(page.getByTestId('editor-dirty')).toContainText('Unsaved');
  await expect(page.getByTestId('editor-errors')).toContainText('No validation errors');
  await page.getByTestId('editor-fill-image').click();
  await expect(page.getByTestId('editor-status')).toContainText('Filled whole image with stone panels at z0');
  await expect(page.getByTestId('editor-errors')).toContainText('No validation errors');
  await page.getByTestId('editor-undo').click();
  await page.getByTestId('editor-undo').click();
  await expect(page.getByTestId('editor-dirty')).not.toContainText('Unsaved');
  expect(errors).toEqual([]);
});

test('map editor toggles a panel between walkable and blocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/dev/map-editor.html?world=c2.captains-alley&encounter=c2-s2-cells');
  await expect(page.getByTestId('editor-canvas')).toBeVisible();
  await clickCell(page, 11, 14, 0);
  await expect(page.getByTestId('editor-selection')).toContainText('Selected 1 panel(s)');
  await page.getByTestId('editor-walkable').uncheck();
  await page.getByTestId('editor-apply-walkable').click();
  await expect(page.getByTestId('editor-status')).toContainText('Set 1 panel(s) as blocked');
  await expect(page.getByTestId('editor-dirty')).toContainText('Unsaved');
  await expect(page.getByTestId('editor-errors')).toContainText('No validation errors');
  await clickCell(page, 11, 14, 0);
  await expect(page.getByTestId('editor-status')).toContainText('blocked');
  await page.getByTestId('editor-walkable').check();
  await page.getByTestId('editor-apply-walkable').click();
  await expect(page.getByTestId('editor-status')).toContainText('Set 1 panel(s) as walkable');
  expect(errors).toEqual([]);
});

test('map editor drags the whole panel grid at once and undo restores the origin', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/dev/map-editor.html?world=c2.captains-alley&encounter=c2-s2-cells');
  await expect(page.getByTestId('editor-canvas')).toBeVisible();
  const gridX = page.getByTestId('editor-grid-x');
  const gridY = page.getByTestId('editor-grid-y');
  const initialX = Number(await gridX.inputValue());
  const initialY = Number(await gridY.inputValue());
  await page.getByTestId('editor-mode-move-grid').click();
  await expect(page.getByTestId('editor-status')).toContainText('Move all panels');
  const canvas = page.getByTestId('editor-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const dims = await canvas.evaluate((node) => {
    const element = node as HTMLCanvasElement;
    return { width: element.width, height: element.height };
  });
  const fit = Math.min(box.width / dims.width, box.height / dims.height);
  const startX = box.x + box.width / 2;
  const startY = box.y + box.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 32 * fit, startY - 16 * fit, { steps: 6 });
  await page.mouse.up();
  await expect(gridX).toHaveValue(String(initialX + 4));
  await expect(gridY).toHaveValue(String(initialY - 2));
  await expect(page.getByTestId('editor-status')).toContainText(`Moved all panels for grid origin (${initialX + 4}, ${initialY - 2})`);
  await expect(page.getByTestId('editor-dirty')).toContainText(mapPath);
  await expect(page.getByTestId('editor-undo')).toBeEnabled();
  await page.getByTestId('editor-undo').click();
  await expect(gridX).toHaveValue(String(initialX));
  await expect(gridY).toHaveValue(String(initialY));
  await expect(page.getByTestId('editor-dirty')).toContainText('No unsaved changes');
  expect(errors).toEqual([]);
});

test('map editor zooms the canvas and pans the view with pan mode and wheel', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/dev/map-editor.html?world=c2.captains-alley&encounter=c2-s2-cells');
  const canvas = page.getByTestId('editor-canvas');
  await expect(canvas).toBeVisible();
  const label = page.getByTestId('editor-zoom-label');
  await expect(label).toHaveText('100%');
  const initialBox = (await canvas.boundingBox())!;

  await page.getByTestId('editor-zoom-out').click();
  await expect(label).toHaveText('80%');
  await page.getByTestId('editor-zoom-fit').click();
  await expect(label).toHaveText('100%');
  await page.getByTestId('editor-zoom-in').click();
  await expect(label).toHaveText('125%');
  const zoomedBox = (await canvas.boundingBox())!;
  expect(zoomedBox.width).toBeCloseTo(initialBox.width, 1);
  expect(zoomedBox.height).toBeCloseTo(initialBox.height, 1);
  await page.getByTestId('editor-zoom-fit').click();
  await expect(label).toHaveText('100%');

  await page.getByTestId('editor-zoom-in').click();
  await page.getByTestId('editor-zoom-in').click();
  await page.getByTestId('editor-zoom-in').click();
  await expect(label).toHaveText('195%');

  const wrap = page.locator('.editor-canvas-wrap');
  await page.getByTestId('editor-mode-pan').click();
  await expect(page.getByTestId('editor-status')).toContainText('Pan: drag anywhere on the map');
  const wrapBox = (await wrap.boundingBox())!;
  const startX = wrapBox.x + wrapBox.width / 2;
  const startY = wrapBox.y + wrapBox.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX - 120, startY - 80, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => Number(await wrap.getAttribute('data-pan-x'))).toBeLessThan(-50);
  await expect.poll(async () => Number(await wrap.getAttribute('data-pan-y'))).toBeLessThan(-30);

  // Ctrl+wheel zooms in place.
  await page.getByTestId('editor-mode-select').click();
  await wrap.evaluate((node) => {
    node.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, ctrlKey: true, bubbles: true, cancelable: true }));
  });
  await expect(label).toHaveText('225%');
  await page.getByTestId('editor-zoom-fit').click();
  await expect(label).toHaveText('100%');
  await expect(wrap).toHaveAttribute('data-pan-x', '0.00');
  await expect(wrap).toHaveAttribute('data-pan-y', '0.00');
  expect(errors).toEqual([]);
});
