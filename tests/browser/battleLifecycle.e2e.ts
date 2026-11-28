import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url)).replaceAll('\\', '/').replace(/\/$/, '');
const fsRoot = `/@fs/${repositoryRoot.replace(/^\/+/, '')}`;

test('disposes twice and remounts with one canvas, one click command and no stale controls or callbacks', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?seed=2');
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  await page.evaluate(async () => {
    const path = '/main.ts';
    const app = await import(path);
    const stale = document.querySelector('#action-list button:last-child') as HTMLButtonElement;
    app.disposeStandaloneBattle(); app.disposeStandaloneBattle();
    app.openStandaloneBattle();
    stale.click();
    window.dispatchEvent(new Event('resize'));
  });
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(page.getByTestId('turn-label')).toContainText('ally-1');
  await expect(page.getByTestId('battle-log').locator('li')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pass turn', exact: true }).evaluate((button) => {
    (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click();
  });
  await expect(page.getByTestId('turn-label')).toContainText('ally-2');
  await expect(page.getByTestId('battle-log').locator('li')).toHaveCount(1);
  await page.waitForTimeout(800);
  await expect(page.getByTestId('turn-label')).toContainText('ally-2');
  await expect(page.locator('canvas')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('ignores an asynchronous response from a disposed presentation without issuing cancellation or completion', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?seed=2');
  const result = await page.evaluate(async (root) => {
    const appPath = '/main.ts', screenPath = '/app/battleScreen.ts';
    const enginePath = `${root}/src/index.ts`, sessionPath = `${root}/src/presentation/battleSession.ts`, fixturePath = `${root}/data/prototype/console.json`;
    const app = await import(appPath), screen = await import(screenPath);
    const engine = await import(enginePath), session = await import(sessionPath), fixture = await import(fixturePath);
    app.disposeStandaloneBattle();
    const initial = session.createBattle(engine.loadContent(JSON.stringify(fixture.default)).value, 'test-4v2', 2).value;
    let calls = 0;
    let resolve: (value: unknown) => void = () => {};
    const old = screen.openBattleScreen({ initial, submit() {
      calls++;
      return new Promise((done) => { resolve = done; });
    } });
    const stale = document.querySelector('#action-list button:last-child') as HTMLButtonElement;
    stale.click(); stale.click();
    old.dispose(); old.dispose();
    app.openStandaloneBattle();
    resolve(session.performBattleAction(initial, { type: 'pass' }));
    await Promise.resolve(); await Promise.resolve();
    stale.click();
    old.present(initial);
    return { calls, turn: document.getElementById('turn-label')!.textContent, log: document.getElementById('battle-log')!.children.length };
  }, fsRoot);
  expect(result).toEqual({ calls: 1, turn: 'Turn: ally-1', log: 0 });
  await expect(page.locator('canvas')).toHaveCount(1);
  await page.waitForTimeout(800);
  await expect(page.getByTestId('turn-label')).toHaveText('Turn: ally-1');
  expect(errors).toEqual([]);
});
