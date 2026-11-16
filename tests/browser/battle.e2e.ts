import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const target = (page: Page, id: string) => page.getByRole('button', { name: new RegExp(`^Target ${id},`) });
const hp = async (page: Page, id: string) => Number(await page.getByTestId(`hp-${id}`).getAttribute('value'));

test('uses the reference HTML chrome and keeps square portraits in the HUD and turn strip', async ({ page }, info) => {
  await page.goto('/?seed=2');
  await expect(page.locator('.target').first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('hud-desktop.png'), fullPage: true });
  const chrome = await page.evaluate(() => {
    const card = document.querySelector('.target')!;
    const hud = document.querySelector('.battle-hud')!;
    const panel = document.querySelector('.active-character')!;
    const meter = card.querySelector('.meter')!;
    const style = getComputedStyle(card);
    const bar = getComputedStyle(meter);
    return {
      cardBorder: style.borderTopWidth,
      cardShadow: style.boxShadow,
      meterBorder: bar.borderTopWidth,
      meterRadius: bar.borderTopLeftRadius,
      hudTop: getComputedStyle(hud).borderTopWidth,
      panelBorder: getComputedStyle(panel).borderTopWidth,
      panelRadius: getComputedStyle(panel).borderTopLeftRadius,
    };
  });
  // Only the health bar is drawn under each figure, so the frame lives on the meter.
  expect(chrome.cardBorder).toBe('0px');
  expect(chrome.cardShadow).toBe('none');
  expect(chrome.meterBorder).toBe('2px');
  expect(chrome.meterRadius).toBe('4px');
  expect(chrome.hudTop).toBe('5px');
  expect(chrome.panelBorder).toBe('3px');
  expect(chrome.panelRadius).toBe('7px');
  // Track sizes must include the gaps, so the last panel cannot push past the HUD.
  const fit = await page.evaluate(() => {
    const hud = document.querySelector('.battle-hud') as HTMLElement;
    const detail = document.querySelector('[data-testid=ability-detail]')!.getBoundingClientRect();
    return { scroll: hud.scrollWidth, client: hud.clientWidth, detailRight: detail.right, hudRight: hud.getBoundingClientRect().right };
  });
  expect(fit.scroll).toBeLessThanOrEqual(fit.client + 1);
  expect(fit.detailRight).toBeLessThanOrEqual(fit.hudRight + 1);
  // Both HUD portraits are square-ish: the same art at two sizes, never a tall rectangle.
  for (const selector of ['#active-portrait', '#timeline img']) {
    const ratio = await page.locator(selector).first().evaluate((image) => {
      const bounds = image.getBoundingClientRect();
      return bounds.width / bounds.height;
    });
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1.15);
  }
  const turnPortrait = await page.getByTestId('timeline').locator('img').first().boundingBox();
  expect(turnPortrait!.width).toBeGreaterThanOrEqual(50);
  // Ally portraits are the shared character expression sprites, not generated placeholders.
  const allySources = await page.getByTestId('timeline').locator('li.ally img').evaluateAll((images) =>
    images.map((image) => (image as HTMLImageElement).src));
  expect(new Set(allySources).size).toBe(4);
  for (const source of allySources) expect(source).toMatch(/\.png$/);
  const activePortrait = await page.locator('#active-portrait').evaluate((image) => (image as HTMLImageElement).src);
  expect(allySources).toContain(activePortrait);
  for (const width of [900, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.getByTestId('battle-hud')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    for (const id of ['active-character', 'action-menu', 'ability-tray', 'ability-detail']) {
      const panel = page.getByTestId(id);
      expect(await panel.evaluate((node) => node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    }
    await page.screenshot({ path: info.outputPath(`hud-${width}.png`), fullPage: true });
  }
});

async function attack(page: Page, id: string) {
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  await target(page, id).click();
  await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
}

test('renders the 4v2 battle and commits exactly one selected ability/target action', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto('/?seed=2');
  await expect(page.getByRole('heading', { name: 'Discord Survivors 2', exact: true })).toBeVisible();
  await expect(page.getByTestId('turn-label')).toContainText('ally-1');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Target / })).toHaveCount(6);
  await expect(page.getByTestId('timeline').locator('li')).toHaveCount(10);
  await expect(page.getByRole('button', { name: 'Choose an ability', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Test Strike/ })).toContainText('3 damage');
  await page.screenshot({ path: info.outputPath('initial.png'), fullPage: true });
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  await expect(page.getByRole('button', { name: 'Use Test Strike', exact: true })).toBeDisabled();
  await target(page, 'enemy-1').click();
  // Two click events on the same old control must not issue an action for the next actor.
  await page.getByRole('button', { name: 'Use Test Strike', exact: true }).evaluate((button) => {
    (button as HTMLButtonElement).click(); (button as HTMLButtonElement).click();
  });
  await expect(page.getByTestId('turn-label')).toContainText('ally-2');
  expect(await hp(page, 'enemy-1')).toBe(9);
  await expect(page.getByTestId('battle-log')).toContainText('ally-1 uses test-strike on enemy-1');
  await expect(page.getByTestId('battle-log').locator('li')).toHaveCount(1);
  await page.screenshot({ path: info.outputPath('after-attack.png'), fullPage: true });
  expect(errors).toEqual([]);
});

test('animates a resolved action and moves the turn carousel', async ({ page }, info) => {
  await page.goto('/?seed=2');
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  await target(page, 'enemy-1').click();
  await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: info.outputPath('action-feedback.png'), fullPage: true });
  const floater = page.locator('.floater').first();
  await expect(floater).toBeVisible();
  await expect(floater).toContainText('-3');
  const pacing = await page.evaluate(() => ({
    floater: getComputedStyle(document.querySelector('.floater')!).animationDuration,
    carousel: getComputedStyle(document.querySelector('#timeline li')!).transitionDuration,
  }));
  expect(parseFloat(pacing.floater)).toBeGreaterThanOrEqual(1.4);
  expect(parseFloat(pacing.carousel)).toBeGreaterThanOrEqual(0.5);
  await expect(page.locator('.portrait-frame.swap')).toHaveCount(1);
  const transition = await page.getByTestId('timeline').locator('li').first()
    .evaluate((item) => getComputedStyle(item).transitionProperty);
  expect(transition).toContain('transform');
  const centering = await target(page, 'ally-1').evaluate((card) => getComputedStyle(card).translate);
  expect(centering).toContain('-50%');
});

test('limits targets to the ability policy declared in content', async ({ page }) => {
  await page.goto('/?seed=2');
  const card = (id: string) => page.locator(`#target-${id}`);
  for (const id of ['ally-1', 'ally-2', 'ally-3', 'ally-4']) await expect(card(id)).toBeDisabled();
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  for (const id of ['ally-1', 'ally-2', 'ally-3', 'ally-4']) await expect(card(id)).toBeDisabled();
  for (const id of ['enemy-1', 'enemy-2']) await expect(card(id)).toBeEnabled();
  await page.getByRole('button', { name: /^Test Heal/ }).click();
  for (const id of ['enemy-1', 'enemy-2']) await expect(card(id)).toBeDisabled();
  for (const id of ['ally-1', 'ally-2', 'ally-3', 'ally-4']) await expect(card(id)).toBeEnabled();
  await page.getByRole('button', { name: 'Rescue ally', exact: true }).click();
  for (const id of ['enemy-1', 'enemy-2', 'ally-1']) await expect(card(id)).toBeDisabled();
});

test('shows spell charges as pips and keeps cantrips unlimited', async ({ page }) => {
  await page.goto('/?seed=2');
  const heal = page.getByRole('button', { name: /^Test Heal/ });
  const strike = page.getByRole('button', { name: /^Test Strike/ });
  await expect(heal.locator('.pip')).toHaveCount(3);
  await expect(heal.locator('.pip.filled')).toHaveCount(3);
  await expect(heal.locator('.uses-badge')).toHaveText('3');
  await expect(strike.locator('.pip')).toHaveCount(0);
  await expect(strike.locator('.uses-badge')).toHaveText('∞');
  await strike.click();
  await expect(page.locator('#ability-kind')).toContainText('cantrip');
  await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  await heal.click();
  await expect(page.locator('#ability-kind')).toContainText('3 uses');
});

test('automates enemy actions, heals through the engine, and keeps ten future turns visible', async ({ page }) => {
  await page.goto('/?seed=2');
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  await expect(page.getByTestId('battle-log')).toContainText('enemy-1 uses test-strike');
  await expect(page.getByTestId('battle-log')).toContainText('enemy-2 uses test-strike');
  const allies = ['ally-1', 'ally-2', 'ally-3', 'ally-4'];
  let injured: string | undefined;
  for (const id of allies) if (await hp(page, id) < 20) { injured = id; break; }
  expect(injured).toBeTruthy();
  const before = await hp(page, injured!);
  await page.getByRole('button', { name: /^Test Heal/ }).click();
  await target(page, injured!).click();
  await page.getByRole('button', { name: 'Use Test Heal', exact: true }).click();
  expect(await hp(page, injured!)).toBe(Math.min(20, before + 2));
  await expect(page.getByTestId('battle-log')).toContainText('heals 2 HP');
  await expect(page.getByTestId('timeline').locator('li')).toHaveCount(10);
});

test('reaches victory by real controls and disables further combat actions', async ({ page }, info) => {
  await page.goto('/?seed=2');
  for (let i = 0; i < 60 && await page.getByTestId('outcome').textContent() !== 'Victory'; i++) {
    await attack(page, await hp(page, 'enemy-1') > 0 ? 'enemy-1' : 'enemy-2');
  }
  await expect(page.getByTestId('outcome')).toHaveText('Victory');
  expect(await hp(page, 'enemy-1')).toBe(0);
  expect(await hp(page, 'enemy-2')).toBe(0);
  await expect(page.getByRole('button', { name: 'Pass turn', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Target enemy-1,/ })).toBeDisabled();
  await expect(page.getByTestId('battle-log')).toContainText('Outcome: victory');
  await page.screenshot({ path: info.outputPath('victory.png'), fullPage: true });
});

test('fits a narrow viewport and supports keyboard target selection', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?seed=2');
  await page.getByRole('button', { name: /^Test Strike/ }).focus();
  await page.keyboard.press('Enter');
  await target(page, 'enemy-1').focus();
  await page.keyboard.press('Enter');
  await expect(target(page, 'enemy-1')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('mobile.png'), fullPage: true });
});

test('selects an enemy through the actual Phaser canvas pointer hit area', async ({ page }) => {
  await page.goto('/?seed=2');
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  const canvas = page.locator('canvas');
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  // The arena is width-fitted and bottom-anchored, so the authored point maps through that transform.
  const zoom = box!.width / 1440;
  const offsetX = 0;
  const offsetY = box!.height - 650 * zoom;
  await canvas.click({ position: { x: offsetX + 1010 * zoom, y: offsetY + 360 * zoom } });
  await expect(target(page, 'enemy-1')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Use Test Strike', exact: true })).toBeEnabled();
});

test('shows defeat and starts a new battle only on an explicit new-battle click', async ({ page }) => {
  await page.goto('/?seed=2');
  for (let i = 0; i < 160 && await page.getByTestId('outcome').textContent() !== 'Defeat'; i++) {
    await page.getByRole('button', { name: 'Pass turn', exact: true }).click();
  }
  await expect(page.getByTestId('outcome')).toHaveText('Defeat');
  await expect(page.getByRole('button', { name: 'Pass turn', exact: true })).toBeDisabled();
  await expect(page.getByTestId('battle-log')).toContainText('Outcome: defeat');
  await page.getByRole('button', { name: 'New battle', exact: true }).click();
  await expect(page.getByTestId('turn-label')).toContainText('ally-1');
  expect(await hp(page, 'ally-1')).toBe(20);
  await expect(page.getByTestId('battle-log').locator('li')).toHaveCount(0);
});

test('shows on-hit status durations supplied through content and updates the forecast', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  const fixture = JSON.parse(readFileSync('data/prototype/console.json', 'utf8'));
  fixture.abilities[0].onHit = [{ type: 'prone', turns: 2 }];
  let routed = 0;
  await page.route('**/data/prototype/console.json*', (route) => {
    routed++;
    return route.fulfill({ contentType: 'application/javascript', body: `export default ${JSON.stringify(fixture)}` });
  });
  await page.goto('/?seed=2');
  await attack(page, 'enemy-1');
  expect(routed).toBeGreaterThan(0);
  await expect(target(page, 'enemy-1')).toContainText('prone (2)');
  await expect(page.getByTestId('timeline').locator('li')).toHaveCount(10);
  expect(errors).toEqual([]);
});

test('shows engine-backed combat detail instead of a bare dashboard', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?seed=2');
  const active = page.getByTestId('active-character');
  await expect(active).toContainText('SPD');
  await expect(active.locator('.stat-chip')).toHaveCount(3);
  await expect(active.locator('.vital-bar')).toHaveCount(1);
  await expect(page.getByTestId('action-menu')).toContainText('Commands');
  await expect(page.getByTestId('ability-tray')).toContainText('Abilities');
  await expect(page.getByTestId('ability-detail')).toContainText('Details');
  await expect(page.locator('.ability img')).toHaveCount(2);
  const ally = target(page, 'ally-1');
  await expect(ally).toHaveAttribute('aria-label', /Test Ally/);
  await expect(ally.locator('.conditions')).toHaveCount(0);
  await expect(page.getByTestId('timeline').locator('li').first()).toHaveClass(/current/);
  const portraits = await page.getByTestId('timeline').locator('img').evaluateAll((images) =>
    new Set(images.map((image) => (image as HTMLImageElement).src)).size);
  expect(portraits).toBeGreaterThanOrEqual(5);
  await page.screenshot({ path: info.outputPath('detail.png'), fullPage: true });
});

test('uses the reference composition: dominant arena, top portraits and one bottom HUD', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/?seed=2');
  await expect(page.getByTestId('battle-hud')).toBeVisible();
  const arena = await page.locator('.battlefield').boundingBox();
  const hud = await page.getByTestId('battle-hud').boundingBox();
  const timeline = await page.getByTestId('timeline').boundingBox();
  expect(arena!.width).toBeGreaterThan(1400);
  expect(arena!.height).toBeGreaterThan(550);
  expect(hud!.y).toBeGreaterThan(600);
  expect(hud!.width).toBeGreaterThan(1400);
  expect(hud!.height).toBeLessThan(240);
  expect(timeline!.y).toBeLessThan(100);
  await expect(page.getByTestId('timeline').locator('img')).toHaveCount(10);
  for (const section of ['active-character', 'action-menu', 'ability-tray', 'ability-detail']) {
    const box = await page.getByTestId(section).boundingBox();
    expect(box!.y).toBeGreaterThanOrEqual(hud!.y);
    expect(box!.y + box!.height).toBeLessThanOrEqual(hud!.y + hud!.height + 1);
  }
  const health = await page.getByTestId('hp-ally-1').boundingBox();
  expect(health!.y).toBeLessThan(hud!.y);
  expect(health!.y).toBeGreaterThan(arena!.height * 0.6);
  await page.screenshot({ path: info.outputPath('reference-layout.png'), fullPage: true });
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect.poll(async () => {
    const canvas = await page.locator('canvas').boundingBox();
    const card = await target(page, 'enemy-1').boundingBox();
    const zoom = canvas!.width / 1440;
    const expected = canvas!.x + 1010 * zoom;
    return Math.abs(card!.x + card!.width / 2 - expected);
  }).toBeLessThan(3);
  await page.screenshot({ path: info.outputPath('reference-wide.png'), fullPage: true });
});
