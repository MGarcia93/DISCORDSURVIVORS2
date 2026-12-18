import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';

test('renders owner statuses and starts only the available node', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/map.html?fixture=alpha&state=negotiated');
  await enterCurrentStage(page);
  await expect(page.getByTestId('map-fixture')).toContainText('Cinder Road');
  await expect(page.getByTestId('map-chapter')).toHaveText('Cinder Road');
  await expect(page.getByTestId('map-stage')).toContainText('Stage 4 of 6 · Wayfarer Camp');
  await expect(page.getByTestId('map-step')).toHaveText('Step 3 of 3');
  await expect(page.getByTestId('map-phase')).toHaveText('Choose an available node');
  const nodes = page.getByTestId('map-nodes').getByRole('button');
  await expect(nodes).toHaveCount(3);
  await expect(nodes.nth(0)).toContainText('Resolved · Completed');
  await expect(nodes.nth(1)).toContainText('Resolved · Negotiated');
  await expect(nodes.nth(2)).toContainText('Available');
  await expect(nodes.nth(2)).toHaveAttribute('data-available', 'true');
  await nodes.nth(0).dispatchEvent('click');
  await expect(page.getByTestId('map-request')).toHaveText('No node started');
  await nodes.nth(2).click();
  await expect(page.getByTestId('map-request')).toContainText('Activity started: alpha.campfire');
  await expect(page.getByTestId('map-phase')).toHaveText('Activity in progress: Rest');
  await expect(page.getByTestId('map-nodes').getByRole('button').nth(2)).toHaveAttribute('data-available', 'false');
  expect(errors).toEqual([]);
});

test('supports keyboard traversal and refuses to start a non-available node', async ({ page }) => {
  await page.goto('/map.html?fixture=alpha&state=negotiated');
  await enterCurrentStage(page);
  const nodes = page.getByTestId('map-nodes').getByRole('button');
  await expect(nodes.nth(2)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(nodes.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('map-request')).toHaveText('No node started');
  await page.keyboard.press('Home');
  await expect(nodes.nth(0)).toBeFocused();
  await page.keyboard.press('End');
  await expect(nodes.nth(2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('map-request')).toContainText('Activity started: alpha.campfire');
});

test('stays readable without horizontal overflow on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/map.html?fixture=beta&state=negotiated');
  await enterCurrentStage(page);
  await expect(page.getByTestId('map-fixture')).toContainText('Glimmer Coast');
  const nodes = page.getByTestId('map-nodes').getByRole('button');
  await expect(nodes).toHaveCount(3);
  const boxes = await nodes.evaluateAll((list) => list.map((node) => {
    const box = node.getBoundingClientRect();
    return { top: box.top, left: box.left, width: box.width };
  }));
  expect(boxes[0]?.left).toBeLessThan(boxes[1]?.left ?? Number.NEGATIVE_INFINITY);
  expect(boxes[1]?.left).toBeLessThan(boxes[2]?.left ?? Number.NEGATIVE_INFINITY);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  for (const node of await nodes.all()) await expect(node).toBeVisible();
  await nodes.nth(2).focus();
  await page.keyboard.press('ArrowUp');
  await expect(nodes.nth(1)).toBeFocused();
});

test('stage route lists only the current stage steps, never another stage node', async ({ page }) => {
  await page.goto('/map.html?fixture=alpha&state=ready');
  await enterCurrentStage(page);
  const nodes = page.getByTestId('map-nodes').getByRole('button');
  await expect(nodes).toHaveCount(1);
  await expect(nodes.nth(0)).toHaveAttribute('data-node-id', 'alpha.briefing');
  await expect(nodes.nth(0)).toHaveAttribute('data-available', 'true');
  await expect(page.locator('button[data-node-id="alpha.ridge"], button[data-node-id="alpha.skirmish"]')).toHaveCount(0);
  await expect(page.getByTestId('map-step')).toHaveText('Step 1 of 1');
  await expect(page.getByTestId('map-paths').locator('path[data-from]')).toHaveCount(0);
});

test('the same presentation source serves the second fixture with only content changes', async ({ page }) => {
  const shape = async () => page.getByTestId('map-nodes').getByRole('button').evaluateAll((list) => list.map((node) => ({
    type: node.getAttribute('data-type'), status: node.getAttribute('data-status'), available: node.getAttribute('data-available'),
  })));
  await page.goto('/map.html?fixture=alpha&state=negotiated');
  await enterCurrentStage(page);
  const alphaShape = await shape();
  const alphaStage = await page.getByTestId('map-stage').innerText();
  await page.goto('/map.html?fixture=beta&state=negotiated');
  await enterCurrentStage(page);
  expect(await shape()).toEqual(alphaShape);
  const betaStage = await page.getByTestId('map-stage').innerText();
  expect(betaStage).not.toBe(alphaStage);
  expect(betaStage).toContain('Driftwood Camp');
});

test('re-presents after a committed victory and a disposed screen cannot start a stale node', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/map.html?fixture=alpha&state=negotiated');
  const result = await page.evaluate(async () => {
    const screenPath = '/campaign/mapScreen.ts';
    const modelPath = '/campaign/mapModel.ts';
    const fixturesPath = '/campaign/fixtures.ts';
    const screenModule = await import(screenPath);
    const model = await import(modelPath);
    const fixtures = await import(fixturesPath);
    const alpha = fixtures.mapFixtures.find((entry: { id: string }) => entry.id === 'alpha');
    const run = fixtures.prepareScenario(alpha, 'negotiated');
    const host = document.createElement('div');
    document.body.append(host);
    const starts: string[] = [];
    const map = screenModule.openCampaignMap(host, { onStart(nodeId: string) {
      starts.push(nodeId);
      const rejection = run.startNode(nodeId);
      if (rejection) throw new Error(rejection);
    } });
    const present = (): void => { map.present(model.projectCampaignMap(alpha.definition, run.view())); };
    present();
    (host.querySelector('[data-testid="map-enter-stage"]') as HTMLElement).click();
    const first = host.querySelector('button[data-available="true"]') as HTMLButtonElement;
    first.click();
    present();
    run.finish('completed');
    present();
    (host.querySelector('[data-testid="map-enter-stage"]') as HTMLElement).click();
    const gate = host.querySelector('button[data-available="true"]') as HTMLButtonElement;
    gate.click();
    present();
    run.finish('victory');
    present();
    (host.querySelector('[data-testid="map-enter-stage"]') as HTMLElement).click();
    const afterReturn = {
      phase: host.querySelector('[data-testid="map-phase"]')?.textContent,
      stage: host.querySelector('[data-testid="map-stage"]')?.textContent,
      nodes: [...host.querySelectorAll('button[data-node-id]')].map((node) => ({
        status: node.getAttribute('data-status'), available: node.getAttribute('data-available'),
      })),
    };
    const attached = host.querySelector('button[data-node-id]') as HTMLButtonElement;
    map.dispose();
    map.dispose();
    attached.click();
    map.present(model.projectCampaignMap(alpha.definition, run.view()));
    return { starts, afterReturn, afterDispose: host.querySelectorAll('[data-testid="campaign-map"]').length };
  });
  expect(result.starts).toEqual(['alpha.campfire', 'alpha.gate']);
  expect(result.afterReturn).toEqual({
    phase: 'Choose an available node',
    stage: 'Stage 6 of 6 · Aftermath',
    nodes: [{ status: 'available', available: 'true' }],
  });
  expect(result.afterDispose).toBe(0);
  expect(errors).toEqual([]);
});
