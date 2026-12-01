import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Shared tactical board interaction for campaign flows. Cells are read from the vitals data. */
const VIEW = { w: 980, h: 600, halfW: 64, halfH: 32, level: 32, originX: 490, originY: 110 };

export function projected(cell: { x: number; y: number }, elevation: number) {
  const baseX = VIEW.originX + (cell.x - cell.y) * VIEW.halfW;
  const baseY = VIEW.originY + (cell.x + cell.y) * VIEW.halfH - elevation * VIEW.level;
  return { x: baseX, y: baseY };
}

export async function clickTacticalCell(page: Page, cell: { x: number; y: number }, _elevation = 0) {
  const box = await page.locator('#board').boundingBox();
  if (!box) throw new Error('Missing tactical board');
  const point = await page.evaluate((target) => (window as any).__tacticalProject(target), cell);
  await page.mouse.click(box.x + point.x, box.y + point.y);
}

export interface TacticalUnit {
  readonly id: string;
  readonly hp: number;
  readonly max: number;
  readonly cell: { x: number; y: number };
  readonly elevation: number;
  readonly active: boolean;
}
export async function readTacticalUnits(page: Page): Promise<TacticalUnit[]> {
  return page.locator('#vitals li').evaluateAll((nodes) => nodes.map((node) => {
    const [x, y] = (node.getAttribute('data-cell') ?? '0,0').split(',').map(Number);
    return { id: node.getAttribute('data-unit') ?? '', hp: Number(node.getAttribute('data-hp')),
      max: Number(node.getAttribute('data-max')),
      cell: { x: x ?? 0, y: y ?? 0 }, elevation: Number(node.getAttribute('data-elevation')),
      active: node.getAttribute('data-active') === 'true' };
  }));
}

const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const same = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => distance(a, b) === 0;
const neighbors = (cell: { x: number; y: number }) =>
  [{ x: cell.x + 1, y: cell.y }, { x: cell.x - 1, y: cell.y },
    { x: cell.x, y: cell.y + 1 }, { x: cell.x, y: cell.y - 1 }];

export async function battleFinished(page: Page): Promise<boolean> {
  if ((await page.locator('#board').count()) === 0) return true;
  const result = page.getByTestId('app-result');
  if (await result.count() && await result.isVisible()) return true;
  return (await page.getByTestId('dialogue-continue').count()) > 0;
}
/** The board is mounted once the encounter opens; every helper waits for it first. */
async function boardMounted(page: Page): Promise<void> {
  await expect(page.locator('#board')).toHaveCount(1, { timeout: 20_000 });
}
async function messageText(page: Page): Promise<string> {
  const locator = page.locator('.tactical-message');
  if (!(await locator.count())) return '';
  try { return (await locator.textContent({ timeout: 500 })) ?? ''; } catch { return ''; }
}
async function menuReady(page: Page): Promise<boolean> {
  const menu = page.locator('#battle-menu');
  return (await menu.count()) > 0 && !(await menu.isHidden());
}
/** Wait until the board accepts a command again (or the battle leaves the screen). */
async function waitForMenu(page: Page): Promise<boolean> {
  for (let attempt = 0; attempt < 250; attempt++) {
    if (await battleFinished(page)) return false;
    if (await menuReady(page)) return true;
    await page.waitForTimeout(100);
  }
  throw new Error('The tactical menu never became ready');
}

async function strike(page: Page, cell: { x: number; y: number }, elevation: number): Promise<'acted' | 'done' | 'rejected'> {
  await page.getByRole('button', { name: 'Action', exact: true }).click();
  const ability = page.locator('.tactical-actions button')
    .filter({ hasNotText: /^(Items|Inspect|Back)/ }).first();
  await ability.click();
  await clickTacticalCell(page, cell, elevation);
  for (let attempt = 0; attempt < 250; attempt++) {
    if (await battleFinished(page)) return 'done';
    let turn: string;
    try {
      turn = (await page.locator('#turn').textContent({ timeout: 500 })) ?? '';
    } catch {
      // The board can unmount between the check and the read when this strike ends the battle.
      if (await battleFinished(page)) return 'done';
      await page.waitForTimeout(100);
      continue;
    }
    if (turn.includes('acted')) return 'acted';
    const message = await messageText(page);
    if (message.includes('out of range') || message.includes('invalid')) {
      await page.keyboard.press('Escape');
      return 'rejected';
    }
    await page.waitForTimeout(100);
  }
  return 'rejected';
}

/** Click Move and a destination, then wait for the walk to hand control back. */
async function walkTo(page: Page, cell: { x: number; y: number }): Promise<boolean> {
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, cell, 0);
  for (let attempt = 0; attempt < 250; attempt++) {
    if (await battleFinished(page)) return false;
    if (await menuReady(page)) return true;
    const message = await messageText(page);
    if (message.includes('not reachable') || message.includes('invalid')) {
      await page.keyboard.press('Escape');
      return false;
    }
    await page.waitForTimeout(100);
  }
  return false;
}

async function endTurn(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Wait', exact: true }).click();
}

/**
 * Fight until the campaign result or dialogue takes over. Each ready turn strikes an adjacent
 * living enemy, otherwise walks next to one, otherwise waits. Returns when the board is gone.
 */
export async function winTacticalBattle(page: Page, maxMs = 120_000): Promise<void> {
  await boardMounted(page);
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    if (!(await waitForMenu(page))) return;
    const units = await readTacticalUnits(page);
    const active = units.find((unit) => unit.active);
    const enemies = units.filter((unit) => unit.id.startsWith('enemy-') && unit.hp > 0);
    if (active && enemies.length) {
      let target = enemies.find((enemy) => distance(active.cell, enemy.cell) === 1);
      if (!target) {
        const nearest = [...enemies].sort((a, b) => distance(active.cell, a.cell) - distance(active.cell, b.cell))[0]!;
        const stepX = { x: active.cell.x + Math.sign(nearest.cell.x - active.cell.x), y: active.cell.y };
        const stepY = { x: active.cell.x, y: active.cell.y + Math.sign(nearest.cell.y - active.cell.y) };
        const free = [stepX, stepY].filter((cell) => !same(cell, active.cell)
          && !units.some((unit) => same(unit.cell, cell)));
        for (const next of free) {
          if (!(await walkTo(page, next))) continue;
          const moved = (await readTacticalUnits(page)).find((unit) => unit.active);
          target = enemies.find((enemy) => moved && distance(moved.cell, enemy.cell) === 1);
          break;
        }
      }
      if (target) {
        const outcome = await strike(page, target.cell, target.elevation);
        if (outcome === 'done' || await battleFinished(page)) return;
      }
    }
    if (await battleFinished(page)) return;
    if (await menuReady(page)) await endTurn(page);
    await expect.poll(async () => (await battleFinished(page)) || (await menuReady(page)),
      { timeout: 30_000 }).toBe(true);
  }
  throw new Error('The tactical battle did not finish within the turn budget');
}

/** Pass one player turn when the board is ready; a no-op while enemies settle. */
export async function passTurn(page: Page): Promise<void> {
  if (await battleFinished(page) || !(await menuReady(page))) { await page.waitForTimeout(100); return; }
  await endTurn(page);
}

/** Pass every player turn until the campaign leaves the board (used for defeat/death flows). */
export async function waitOutBattle(page: Page, maxMs = 90_000): Promise<void> {
  await boardMounted(page);
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    if (await battleFinished(page)) return;
    if (await menuReady(page)) await endTurn(page);
    await page.waitForTimeout(120);
  }
  throw new Error('The tactical battle never left the board');
}
