import { expect, test } from '@playwright/test';

test('unknown fixture and state are rejected, never silently substituted', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/map.html?fixture=gamma&state=negotiated');
  expect(errors.some((message) => /Unknown fixture/i.test(message))).toBe(true);
  await expect(page.getByTestId('campaign-map')).toHaveCount(0);
  errors.length = 0;
  await page.goto('/map.html?fixture=alpha&state=bogus');
  expect(errors.some((message) => /Unknown fixture state: bogus/i.test(message))).toBe(true);
  await expect(page.getByTestId('campaign-map')).toHaveCount(0);
});

test('a control detached by re-presentation cannot start a node', async ({ page }) => {
  await page.goto('/map.html?fixture=alpha&state=ready');
  const result = await page.evaluate(async () => {
    const screenPath = '/campaign/mapScreen.ts';
    const modelPath = '/campaign/mapModel.ts';
    const fixturesPath = '/campaign/fixtures.ts';
    const screen = await import(screenPath);
    const model = await import(modelPath);
    const fixtures = await import(fixturesPath);
    const alpha = fixtures.mapFixtures.find((entry: { id: string }) => entry.id === 'alpha');
    const run = fixtures.createFixtureRun(alpha);
    const host = document.createElement('div');
    document.body.append(host);
    const starts: string[] = [];
    const map = screen.openCampaignMap(host, { onStart: (id: string) => starts.push(id) });
    const present = (): void => { map.present(model.projectCampaignMap(alpha.definition, run.view())); };
    present();
    (host.querySelector('[data-testid="map-enter-stage"]') as HTMLElement).click();
    const first = host.querySelector('button[data-available="true"]') as HTMLButtonElement;
    first.click();
    present();
    first.click();
    first.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const attached = host.querySelector('button[data-node-id]') as HTMLButtonElement;
    map.dispose();
    attached.click();
    return { starts, sections: host.querySelectorAll('[data-testid="campaign-map"]').length };
  });
  expect(result).toEqual({ starts: ['alpha.briefing'], sections: 0 });
});
