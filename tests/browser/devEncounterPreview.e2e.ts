import { expect, test } from '@playwright/test';
import firstStage from '../../data/encounters/c1-stage1.json' with { type: 'json' };
import secondStage from '../../data/encounters/c1-stage2.json' with { type: 'json' };
import chapterTwo from '../../data/encounters/c2-campaign.json' with { type: 'json' };
import roadAmbush from '../../data/maps/c1/road-ambush.json' with { type: 'json' };

test('map numbers follow the story briefs while map IDs and encounter links stay unchanged', async ({ page }, info) => {
  await page.goto('/dev/maps.html?world=c1.cave-mouth&encounter=c1-s2-guards&preview=1');
  const worlds = page.getByTestId('world');
  await expect(worlds).toHaveValue('c1.cave-mouth');
  await expect(worlds.locator('option:checked')).toHaveText('07 — Entrada de Cragmaw');
  await expect(page.getByTestId('encounter').locator('option:checked'))
    .toHaveText('07 — Entrada de Cragmaw');
  expect(await worlds.locator('optgroup').first().locator('option').evaluateAll(options =>
    options.map(option => (option as HTMLOptionElement).value))).toEqual([
    'c1.road-ambush', 'c1.goblin-patrol', 'c1.cragmaw-reinforcements', 'c1.trail-bend',
    'c1.root-clearing', 'c1.wide-path', 'c1.cave-mouth', 'c1.cave-interior',
    'c1.sildar-chamber', 'c1.klarg-chamber',
  ]);
  await page.screenshot({ path: info.outputPath('numbered-map-desktop.png'), fullPage: true });
  await worlds.selectOption('c2.village-street');
  await expect(worlds.locator('option:checked')).toHaveText('11 / 12 — Phandalin (compartido)');
  await page.getByTestId('encounter').selectOption('c2-s1-street');
  await expect(page.getByTestId('encounter').locator('option:checked'))
    .toHaveText('12 — Refuerzos en el mismo Phandalin');
  expect(new URL(page.url()).searchParams.get('world')).toBe('c2.village-street');
  expect(new URL(page.url()).searchParams.get('encounter')).toBe('c2-s1-street');
  await page.reload();
  await expect(page.getByTestId('encounter')).toHaveValue('c2-s1-street');
  await page.setViewportSize({ width: 900, height: 800 });
  await page.screenshot({ path: info.outputPath('numbered-map-narrow.png'), fullPage: true });
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe('viewer-save-sentinel');
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as any;
    localStorage.setItem('ds2.campaign.slot.1', 'viewer-save-sentinel');
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    const ellipse = CanvasRenderingContext2D.prototype.ellipse;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      store.__previewMarkers = []; store.__previewSheets = [];
      return clear.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.ellipse = function (...args) {
      if (args[2] === 25 && args[3] === 12) (store.__previewMarkers ??= []).push(args.slice(0, 2));
      return ellipse.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (args[0] instanceof HTMLImageElement && args[0].src.includes('/sprites/')) {
        (store.__previewSheets ??= []).push(args[0].src);
      }
      return (draw as any).apply(this, args);
    };
  });
});

test('the viewer draws the party and enemies at real starting cells without altering saves', async ({ page }, info) => {
  await page.goto('/dev/maps.html?world=c1.road-ambush');
  const roster = page.getByTestId('encounter-roster');
  await expect(roster.locator('li')).toHaveCount(6);
  await expect(page.getByTestId('encounter')).toHaveValue('c1-s1-ambush');
  for (const unit of firstStage[0]!.combatants) {
    await expect(roster.locator(`[data-unit="${unit.id}"]`)).toHaveAttribute('data-cell', `${unit.cell.x},${unit.cell.y}`);
  }
  await expect.poll(() => page.evaluate(() => (window as any).__previewSheets?.length ?? 0)).toBe(6);
  const markers = await page.evaluate(() => ({
    width: document.querySelector('canvas')!.width, points: (window as any).__previewMarkers,
  }));
  const imageMap = roadAmbush.imageMap;
  const imageScale = markers.width / imageMap.reference.width;
  for (const unit of firstStage[0]!.combatants) {
    expect(markers.points).toContainEqual([
      (imageMap.origin.x + (unit.cell.x - unit.cell.y) * (imageMap.diamond.width / 2)) * imageScale,
      (imageMap.origin.y + (unit.cell.x + unit.cell.y) * (imageMap.diamond.height / 2)
        - unit.elevation * (imageMap.heightStep ?? 0)) * imageScale,
    ]);
  }
  await page.keyboard.press('ArrowUp');
  await expect(roster.locator('[data-unit="ally-1"]')).toHaveAttribute('data-cell', `${firstStage[0]!.combatants[0]!.cell.x},${firstStage[0]!.combatants[0]!.cell.y}`);
  expect(await page.evaluate(() => localStorage.getItem('ds2.campaign.slot.1'))).toBe('viewer-save-sentinel');
  await page.screenshot({ path: info.outputPath('encounter-deployment.png'), fullPage: true });
  await page.getByTestId('encounter-preview').click();
  await expect(roster).toBeHidden();
  await expect(page.getByTestId('actor')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__previewSheets?.length ?? 0)).toBe(1);
});

test('shared-map selection follows the encounter query and draws every unit with its sprite sheet', async ({ page }) => {
  await page.goto('/dev/maps.html?world=c2.village-street&encounter=c2-s1-street');
  await expect(page.getByTestId('encounter')).toHaveValue('c2-s1-street');
  await expect(page.getByTestId('encounter').locator('option')).toHaveCount(2);
  const roster = page.getByTestId('encounter-roster');
  const fight = chapterTwo.find((encounter) => encounter.id === 'c2-s1-street')!;
  for (const unit of fight.combatants) {
    await expect(roster.locator(`[data-unit="${unit.id}"]`)).toHaveAttribute('data-cell', `${unit.cell.x},${unit.cell.y}`);
  }
  await expect(roster.locator('[data-side="enemy"][data-art="ready"]')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => (window as any).__previewSheets?.length ?? 0)).toBe(7);
  await page.evaluate(() => {
    const select = document.querySelector<HTMLSelectElement>('[data-testid="world"]')!;
    select.value = 'c1.root-clearing'; select.dispatchEvent(new Event('change'));
  });
  await expect(page.getByTestId('encounter')).toHaveValue('c1-s2-wolves');
  const wolves = secondStage.find((encounter) => encounter.id === 'c1-s2-wolves')!;
  await expect(roster.locator('li')).toHaveCount(wolves.combatants.length);
  for (const unit of wolves.combatants) {
    await expect(roster.locator(`[data-unit="${unit.id}"]`)).toHaveAttribute('data-cell', `${unit.cell.x},${unit.cell.y}`);
  }
  expect(page.url()).toContain('encounter=c1-s2-wolves');
});
