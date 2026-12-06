import { expect, test } from '@playwright/test';
import { clickTacticalCell } from './tacticalPlay.js';
import { fileURLToPath } from 'node:url';
import props from '../../web/assets/tilesets/forest/forest_props_v3.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as any;
    const original = CanvasRenderingContext2D.prototype.drawImage;
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.id === 'board') store.__atlasDraws = [];
      return clear.apply(this, args);
    };
    CanvasRenderingContext2D.prototype.drawImage = function (...args: any[]) {
      if (this.canvas.id === 'board' && args[0] instanceof HTMLImageElement) {
        (store.__atlasDraws ??= []).push({ src: args[0].src, rect: args.slice(1), smooth: this.imageSmoothingEnabled });
      }
      return (original as any).apply(this, args);
    };
  });
});

test('loads the configured forest atlases without replacing tactical controls', async ({ page }) => {
  await page.goto('/tactical-battle.html?environment=forest');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-environment', 'forest');
  await expect.poll(async () => page.evaluate(() => (window as any).__atlasDraws
    .filter((draw: any) => draw.src.includes('forest_terrain_v3.png')).length)).toBeGreaterThan(35);
  await expect(page.locator('#turn')).toHaveText('Arquera · move 5/5 · action ready');
  await page.getByRole('button', { name: /^Move/ }).click();
  const point = await page.evaluate(() => (window as any).__tacticalProject({ x: 2, y: 5 }));
  const box = (await page.locator('#board').boundingBox())!;
  await page.mouse.click(box.x + point.x, box.y + point.y);
  await expect(page.locator('#turn')).toHaveText('Arquera · move 4/5 · action ready');
});

test('draws opt-in architecture with its own atlas and preserves depth ordering', async ({ page }, info) => {
  await page.goto('/tactical-battle.html?scene=forest');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.evaluate(async ({ projectRoot }) => {
    const load = (path: string) => import(/* @vite-ignore */ path);
    const [screens, environments, forest, presentation, demo] = await Promise.all([
      load('/tactical/screen.ts'), load('/tactical/environments.ts'),
      load('/tactical/forestDemo.ts'), load(`/@fs${projectRoot}/src/presentation/tacticalBattleSession.ts`),
      load(`/@fs${projectRoot}/src/tactical/demo.ts`),
    ]);
    const session = forest.createForestDemoSession();
    if (!session.ok) throw new Error('Missing test session');
    const initial = presentation.openTacticalBattle(session.value, demo.DEMO_AI_PROFILE).view;
    const host = document.getElementById('tactical-root')!;
    host.replaceChildren();
    screens.createTacticalBattleScreen({ host, initial, theme: 'forest',
      appearance: { ...forest.FOREST_DEMO_APPEARANCE,
        pack: environments.withArchitecture(environments.FOREST_PACK) },
      props: [{ cell: { x: 2, y: 2 }, kind: 'decoration', atlas: 'architecture',
        sprite: 'castle_gatehouse_open', footprint: [{ x: -1, y: -1 }, { x: 0, y: 0 }] }],
      submit: () => ({ ok: false, error: { code: 'test-only', message: 'Rendering test' } }),
    });
  }, { projectRoot: process.cwd() });
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-architecture', 'ready');
  await expect.poll(() => page.evaluate(() => (window as any).__atlasDraws
    .filter((draw: any) => draw.src.includes('ds2_architecture.png')).length)).toBe(1);
  const draws = await page.evaluate(() => (window as any).__atlasDraws
    .filter((draw: any) => draw.src.includes('ds2_architecture.png')));
  expect(draws[0].rect.slice(0, 4)).toEqual([2048, 0, 512, 512]);
  expect(draws[0].smooth).toBe(false);
  const order = await page.evaluate(() => (window as any).__tacticalDrawOrder());
  expect(order.find((entry: any) => entry.label === 'prop:2,2').depth).toBe(4);
  expect(order.every((entry: any, index: number) => index === 0 || entry.depth >= order[index - 1].depth)).toBe(true);
  await page.screenshot({ path: info.outputPath('architecture-desktop.png') });
});

test('outlines the exposed front faces without replacing the tile grid', async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as any;
    const stroke = CanvasRenderingContext2D.prototype.stroke;
    const move = CanvasRenderingContext2D.prototype.moveTo;
    const line = CanvasRenderingContext2D.prototype.lineTo;
    const begin = CanvasRenderingContext2D.prototype.beginPath;
    let points: number[][] = [];
    CanvasRenderingContext2D.prototype.beginPath = function () { points = []; return begin.call(this); };
    CanvasRenderingContext2D.prototype.moveTo = function (x, y) { points.push([x, y]); return move.call(this, x, y); };
    CanvasRenderingContext2D.prototype.lineTo = function (x, y) { points.push([x, y]); return line.call(this, x, y); };
    CanvasRenderingContext2D.prototype.stroke = function (...args: any[]) {
      if (this.canvas.id === 'board' && this.lineJoin === 'bevel') {
        (store.__frontBorders ??= []).push({ points: [...points], color: this.strokeStyle });
      }
      if (this.canvas.id === 'board' && this.lineJoin !== 'bevel' && this.strokeStyle === '#0e150c' && points.length === 4) {
        store.__tileGridStrokes = (store.__tileGridStrokes ?? 0) + 1;
      }
      return (stroke as any).apply(this, args);
    };
  });
  await page.goto('/tactical-battle.html?scene=forest');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect.poll(() => page.evaluate(() => (window as any).__frontBorders?.length ?? 0)).toBeGreaterThan(0);
  const faces = await page.evaluate(() => (window as any).__frontBorders);
  expect(faces.every((face: any) => face.points.length === 4 && face.color === '#0e150c')).toBe(true);
  const expected = await page.evaluate(() => {
    const project = (window as any).__tacticalProject;
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    const box = canvas.getBoundingClientRect();
    const ratio = canvas.width / box.width;
    const point = (x: number, y: number) => {
      const p = project({ x, y });
      return { x: p.x * ratio, y: p.y * ratio };
    };
    const p = point(1, 3), q = point(2, 3), inner = point(0, 0);
    const half = q.x - p.x;
    const face = (x: number, y: number, drop: number) => [[x, y], [x + half, y + half / 2],
      [x + half, y + half / 2 + drop], [x, y + drop]];
    return { exposed: face(p.x - half, p.y, half / 2),
      internal: face(inner.x - half, inner.y, half / 2), grid: (window as any).__tileGridStrokes };
  });
  const matches = (a: number[][], b: number[][]) => a.every((point, i) =>
    point.every((value, j) => Math.abs(value - b[i]![j]!) < 0.01));
  expect(faces.some((face: any) => matches(face.points, expected.exposed))).toBe(true);
  expect(faces.some((face: any) => matches(face.points, expected.internal))).toBe(false);
  // The atlas surface carries its own seams; only exposed front faces get an explicit contour.
  expect(expected.grid ?? 0).toBe(0);
});

test('forest scene renders supplied art and supports stairs and object depth', async ({ page }, info) => {
  await page.goto('/tactical-battle.html?scene=forest');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect.poll(async () => page.evaluate(() => (window as any).__atlasDraws
    .filter((draw: any) => draw.src.includes('forest_props_v3.png')).length)).toBe(6);
  const art = await page.evaluate(() => (window as any).__atlasDraws.filter((draw: any) => draw.src.includes('forest_')));
  expect(art.every((draw: any) => !draw.smooth)).toBe(true);
  const tree = art.find((draw: any) => draw.src.includes('forest_props') &&
    draw.rect[0] === props.frames.tree_big_01.frame.x && draw.rect[1] === props.frames.tree_big_01.frame.y);
  const ground = await page.evaluate(() => {
    const project = (window as any).__tacticalProject;
    const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
    const box = canvas.getBoundingClientRect();
    const point = project({ x: 3, y: 3 });
    const next = project({ x: 4, y: 3 });
    return { x: point.x * canvas.width / box.width, y: point.y * canvas.height / box.height,
      scale: (next.x - point.x) * canvas.width / box.width / 64 };
  });
  expect(tree.rect[4]).toBeCloseTo(ground.x - props.frames.tree_big_01.anchor.x * ground.scale);
  expect(tree.rect[5]).toBeCloseTo(ground.y - props.frames.tree_big_01.anchor.y * ground.scale);
  expect(tree.rect[6] / tree.rect[7]).toBe(1);
  await page.waitForTimeout(120);
  expect(await page.evaluate(() => (window as any).__atlasDraws.filter((draw: any) => draw.src.includes('forest_')))).toEqual(art);
  await page.screenshot({ path: info.outputPath('forest-desktop.png') });
  const walk = async (x: number, y: number) => {
    await page.getByRole('button', { name: /^Move/ }).click();
    await clickTacticalCell(page, { x, y });
    await expect(page.locator('#vitals [data-unit="ranger"]')).toHaveAttribute('data-cell', `${x},${y}`);
    await expect(page.locator('#battle-menu')).toBeVisible();
  };
  const order = () => page.evaluate(() => (window as any).__tacticalDrawOrder().map((entry: any) => entry.label) as string[]);
  await walk(2, 3);
  await expect.poll(async () => {
    const labels = await order();
    return labels.indexOf('unit:ranger') < labels.indexOf('prop:3,3');
  }).toBe(true);
  await walk(2, 4);
  await walk(3, 4);
  await expect.poll(async () => {
    const labels = await order();
    return labels.indexOf('unit:ranger') > labels.indexOf('prop:3,3');
  }).toBe(true);
  await page.getByRole('button', { name: 'Restart', exact: true }).click();
  await walk(1, 4);
  await expect(page.locator('#vitals [data-unit="ranger"]')).toHaveAttribute('data-elevation', '1');
  await walk(1, 3);
  await expect(page.locator('#vitals [data-unit="ranger"]')).toHaveAttribute('data-elevation', '2');
  await page.setViewportSize({ width: 800, height: 900 });
  await page.reload();
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.getByRole('button', { name: 'Map', exact: true }).click();
  await page.screenshot({ path: info.outputPath('forest-narrow.png') });
});

test('walk depth stays interpolated behind trees and foreground platforms', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/tactical-battle.html?scene=forest');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, { x: 2, y: 3 });
  await expect.poll(() => page.evaluate(() => {
    const order = (window as any).__tacticalDrawOrder();
    const unit = order.find((entry: any) => entry.label === 'unit:ranger');
    return (window as any).__tacticalAnimation().walks.length > 0 && unit.depth > 5 && unit.depth < 6 &&
      order.findIndex((entry: any) => entry.label === 'unit:ranger') < order.findIndex((entry: any) => entry.label === 'prop:3,3');
  }), { intervals: [10] }).toBe(true);
  await page.reload();
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await page.getByRole('button', { name: /^Move/ }).click();
  // (0,3) shares its exact projected centre with the elevated (1,4), so the hit test would
  // legitimately pick the front cell. (1,2) is unambiguous and still sits behind the platform.
  await clickTacticalCell(page, { x: 1, y: 2 });
  await expect.poll(() => page.evaluate(() => {
    const order = (window as any).__tacticalDrawOrder();
    const unit = order.find((entry: any) => entry.label === 'unit:ranger');
    return (window as any).__tacticalAnimation().walks.length > 0 && unit.depth < 4 &&
      order.findIndex((entry: any) => entry.label === 'unit:ranger') < order.findIndex((entry: any) => entry.label === 'tile:2,2');
  }), { intervals: [10] }).toBe(true);
});

test('an alternate pack ID and visual footprint do not alter command state', async ({ page }) => {
  await page.goto('/tactical-battle.html');
  await page.evaluate(async (root) => {
    const screen = await import('/tactical/screen.ts' as string);
    const env = await import('/tactical/environments.ts' as string);
    const fixture = await import('/tactical/forestDemo.ts' as string);
    const domain = await import(`/@fs${root}src/presentation/tacticalBattleSession.ts` as string);
    const demo = await import(`/@fs${root}src/tactical/demo.ts` as string);
    const host = document.createElement('div');
    document.body.replaceChildren(host);
    let current = domain.openTacticalBattle(fixture.createForestDemoSession().value, demo.DEMO_AI_PROFILE).view;
    (window as any).__fixtureState = () => JSON.stringify(current);
    screen.createTacticalBattleScreen({ host, initial: current,
      appearance: { ...fixture.FOREST_DEMO_APPEARANCE, pack: { ...env.FOREST_PACK, id: 'alternate-biome' } },
      props: [{ kind: 'cart', cell: { x: 0, y: 0 }, footprint: [{ x: 3, y: 4 }] }],
      submit(command: any) {
        const result = domain.performTacticalCommand(current, command, demo.DEMO_AI_PROFILE);
        if (!result.ok) return result;
        current = result.value.view;
        return { ok: true, value: { view: current, facts: result.value.facts } };
      },
    });
  }, fileURLToPath(new URL('../../', import.meta.url)));
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-environment', 'alternate-biome');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
  await expect.poll(() => page.evaluate(() => (window as any).__tacticalDrawOrder()
    .find((entry: any) => entry.label === 'prop:0,0')?.depth)).toBe(7);
  const before = await page.evaluate(() => (window as any).__fixtureState());
  await page.getByRole('button', { name: /^Move/ }).click();
  await clickTacticalCell(page, { x: 5, y: 0 });
  await expect(page.locator('.tactical-message')).toHaveText('That cell is not reachable with the remaining movement.');
  expect(await page.evaluate(() => (window as any).__fixtureState())).toBe(before);
});

test('reports failed atlases explicitly and keeps battle controls usable', async ({ page }) => {
  await page.route('**/forest_terrain_v3.png*', (route) =>
    route.request().resourceType() === 'image' ? route.abort() : route.continue());
  await page.goto('/tactical-battle.html?environment=forest');
  await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'failed');
  await expect(page.locator('.tactical-message')).toContainText('Terrain assets could not be loaded');
  await expect(page.getByRole('button', { name: 'Wait', exact: true })).toBeVisible();
});

for (const environment of ['cave', 'dungeon', 'mine', 'ruins', 'village']) {
  test(`renders the ${environment} tileset on its own acceptance board`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto(`/tactical-battle.html?scene=${environment}`);
    await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
    await expect(page.locator('.tactical-screen')).toHaveAttribute('data-environment', environment);
    await expect.poll(() => page.evaluate((env) => (window as any).__atlasDraws
      .filter((draw: any) => draw.src.includes(`${env}_terrain.png`)).length, environment)).toBeGreaterThan(35);
    const props = await page.evaluate(() => (window as any).__atlasDraws
      .filter((draw: any) => draw.src.includes('_props.png')).length);
    expect(props).toBeGreaterThanOrEqual(4);
    expect(await page.evaluate(() => (window as any).__atlasDraws
      .filter((draw: any) => draw.src.includes('forest_')).length)).toBe(0);
    await expect(page.getByRole('button', { name: 'Wait', exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath(`${environment}-board.png`) });
    expect(errors).toEqual([]);
  });
}

for (const environment of ['forest', 'cave', 'village']) {
  test(`keeps every ${environment} prop inside the visible board`, async ({ page }) => {
    await page.goto(`/tactical-battle.html?scene=${environment}`);
    await expect(page.locator('.tactical-screen')).toHaveAttribute('data-atlas', 'ready');
    await expect.poll(() => page.evaluate(() => (window as any).__atlasDraws.length)).toBeGreaterThan(20);
    const placement = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
      const height = canvas.getBoundingClientRect().height;
      const props = (window as any).__atlasDraws.filter((draw: any) => draw.src.includes('_props'));
      return { height, count: props.length,
        tops: props.map((draw: any) => draw.rect[5] as number),
        bottoms: props.map((draw: any) => draw.rect[5] + draw.rect[7] as number) };
    });
    expect(placement.count).toBeGreaterThanOrEqual(4);
    // A prop cropped by the canvas reads as hovering over the void.
    expect(placement.tops.every((top: number) => top >= 0)).toBe(true);
    expect(placement.bottoms.every((bottom: number) => bottom <= placement.height)).toBe(true);
  });
}
