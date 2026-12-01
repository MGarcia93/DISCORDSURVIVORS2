import { expect, test } from '@playwright/test';

// Walks, dice and reveals only take time without reduced motion; logic is unchanged.
test.use({ reducedMotion: 'no-preference' });

interface Walk { readonly unitId: string; readonly start: number; readonly end: number }
interface Hit { readonly unitId: string; readonly start: number }
interface Probe { readonly walks: readonly Walk[]; readonly dice: readonly number[]; readonly hits: readonly Hit[] }
interface Sample extends Probe { readonly t: number }
interface Batch { readonly at: number; readonly end: number }

const DICE_ROLL = 420;

test('an enemy walks into range before its dice, damage and hit flash', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await expect(page.locator('#board')).toHaveCount(1);
  await expect(page.locator('#turn')).toContainText('Arquera');

  await page.evaluate(() => {
    const store = window as unknown as { __samples?: unknown[] };
    store.__samples = [];
    const tick = (): void => {
      const probe = (window as unknown as { __tacticalAnimation?: () => Probe }).__tacticalAnimation?.();
      if (probe) store.__samples!.push({ t: performance.now(), ...probe });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  // Every Wait hands the turn to the enemy phase; the samples bracket each batch.
  const batches: Batch[] = [];
  for (let turn = 0; turn < 6; turn++) {
    if (!(await page.locator('#battle-menu').isVisible())) break;
    const at = await page.evaluate(() => performance.now());
    await page.getByRole('button', { name: 'Wait', exact: true }).click();
    for (let attempt = 0; attempt < 200; attempt++) {
      if (await page.locator('#battle-menu').isVisible()) break;
      if ((await page.locator('#banner').count()) > 0 && await page.locator('#banner').isVisible()) break;
      await page.waitForTimeout(50);
    }
    const end = await page.evaluate(() => performance.now());
    batches.push({ at, end });
  }

  const samples = await page.evaluate(() => (window as unknown as { __samples?: unknown[] }).__samples ?? []) as Sample[];
  expect(batches.length).toBeGreaterThan(0);

  let sawWalkAndDice = false;
  for (const batch of batches) {
    const inside = samples.filter((sample) => sample.t >= batch.at && sample.t <= batch.end);
    const walks = new Map<string, Walk>();
    for (const sample of inside) for (const walk of sample.walks) walks.set(`${walk.unitId}:${walk.start}`, walk);
    const dice = new Set<number>();
    for (const sample of inside) for (const start of sample.dice) if (start >= batch.at) dice.add(start);
    const hits = new Map<string, Hit>();
    for (const sample of inside) for (const hit of sample.hits) if (hit.start >= batch.at) hits.set(`${hit.unitId}:${hit.start}`, hit);
    if (!dice.size) continue;

    const diceStarts = [...dice];
    if (walks.size) {
      sawWalkAndDice = true;
      const lastArrival = Math.max(...[...walks.values()].map((walk) => walk.end));
      // The old order rolled the dice first and walked afterwards: the strike came from the old cell.
      expect(Math.min(...diceStarts)).toBeGreaterThanOrEqual(lastArrival);
    }
    // Damage and the hit flash wait for the roll to settle.
    for (const hit of hits.values()) {
      expect(hit.start).toBeGreaterThanOrEqual(Math.min(...diceStarts) + DICE_ROLL);
    }
  }
  // The scenario must actually exercise a walk plus a strike, or it would assert nothing.
  expect(sawWalkAndDice).toBe(true);
});
