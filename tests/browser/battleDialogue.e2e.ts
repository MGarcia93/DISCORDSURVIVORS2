import { expect, test } from '@playwright/test';
import { enterCurrentStage } from './mapNavigation.js';
import { resolve } from 'node:path';

test('opening comments buffer before mount; pausing comments never blocks combat and disposed controls stay inert', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-banter').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-banter.battle"]').click();
  await expect(page.getByTestId('battle-comment-text')).toHaveText('Ready when you are.');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    const covered = await page.evaluate(() => {
      const panel = document.querySelector('[data-testid="battle-comments"]')!.getBoundingClientRect();
      return [...document.querySelectorAll('#timeline li')].some((entry) => {
        const portrait = entry.getBoundingClientRect();
        return panel.left < portrait.right && panel.right > portrait.left && panel.top < portrait.bottom && panel.bottom > portrait.top;
      });
    });
    expect(covered).toBe(false);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByTestId('battle-comments-pause').click();
  await expect(page.getByTestId('battle-comments-state')).toHaveText('Comments paused; combat continues.');
  await page.getByRole('button', { name: /^Test Strike/ }).click();
  await page.getByRole('button', { name: /^Target enemy-1,/ }).click();
  await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
  await expect(page.getByTestId('battle-comment-text')).toHaveText('Ready when you are.');
  await page.getByTestId('battle-comments-pause').click();
  await page.getByTestId('battle-comments-next').click();
  await expect(page.getByTestId('battle-comment-text')).toHaveText('Strike committed against enemy one.');
  const stale = await page.getByTestId('battle-comments-next').elementHandle();
  await page.evaluate(() => (document.querySelector('[data-testid="app-menu"]') as HTMLElement).click());
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await stale!.evaluate((element) => (element as HTMLElement).click());
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-a').click();
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
});

test('warning presenter is text-only, fits desktop/narrow and clears its timer on disposal', async ({ page }) => {
  await page.goto('/shell.html');
  await page.clock.install();
  const result = await page.evaluate(async (consumerPath) => {
    const overlayPath = '/narrative/battleDialogueOverlay.ts';
    const { openBattleDialogueOverlay } = await import(overlayPath);
    const { createBattleDialogue } = await import(consumerPath);
    const consumer = createBattleDialogue([{ id: 'warning', kind: 'warning', text: '<b>Take care.</b>', maxPerEncounter: 1,
      trigger: { type: 'damage.applied' }, speaker: { memberId: 'member', policy: 'participant' } }]);
    const scope = { encounterId: 'encounter', activityInstanceId: 'activity', streamId: 'stream' };
    consumer.begin(scope);
    consumer.accept({ ...scope, id: 'fact', sequence: 1, fact: { type: 'damage.applied', actorId: 'ally', amount: 1, cause: 'turn-start' } },
      [{ memberId: 'member', label: 'Observer', present: true, sheetAlive: false, combatActorId: null, combatAlive: false }]);
    const overlay = openBattleDialogueOverlay(document.body, consumer);
    (window as any).disposeCommentOverlay = overlay.dispose;
    return consumer.pendingCount();
  }, '/@fs' + resolve('src/narrative/battleDialogue.ts'));
  expect(result).toBe(0);
  await expect(page.getByTestId('battle-comments')).toHaveAttribute('data-kind', 'warning');
  await expect(page.getByTestId('battle-comment-text')).toHaveText('<b>Take care.</b>');
  await expect(page.getByTestId('battle-comment-text').locator('b')).toHaveCount(0);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
  await page.evaluate(() => (window as any).disposeCommentOverlay());
  await page.clock.fastForward(7000);
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
});

test('speaker death invalidates a paused visible line without removing the resume control', async ({ page }) => {
  await page.goto('/shell.html');
  await page.clock.install();
  await page.evaluate(async (path) => {
    const { createBattleDialogue } = await import(path);
    const overlayPath = '/narrative/battleDialogueOverlay.ts';
    const { openBattleDialogueOverlay } = await import(overlayPath);
    const consumer = createBattleDialogue([{ id: 'line', trigger: { type: 'turn.started' },
      speaker: { memberId: 'member', policy: 'combatant' }, text: 'Before death', kind: 'comment', maxPerEncounter: 2 }]);
    const scope = { encounterId: 'e', activityInstanceId: 'a', streamId: 's' };
    const speaker = { memberId: 'member', label: 'Companion', present: true, sheetAlive: true, combatActorId: 'ally-1', combatAlive: true };
    consumer.begin(scope);
    consumer.accept({ ...scope, id: 'f1', sequence: 1, fact: { type: 'turn.started', actorId: 'ally-1' } }, [speaker]);
    const overlay = openBattleDialogueOverlay(document.body, consumer);
    (window as any).expireSpeaker = () => {
      consumer.accept({ ...scope, id: 'f2', sequence: 2, fact: { type: 'turn.ended', actorId: 'ally-1', skipped: false } },
        [{ ...speaker, combatAlive: false }]);
      overlay.pump();
    };
    (window as any).disposeCommentOverlay = overlay.dispose;
  }, '/@fs' + resolve('src/narrative/battleDialogue.ts'));
  await page.getByTestId('battle-comments-pause').click();
  await page.evaluate(() => (window as any).expireSpeaker());
  await expect(page.getByTestId('battle-comment-text')).toHaveText('');
  await expect(page.getByRole('button', { name: 'Resume comments', exact: true })).toBeVisible();
  await page.evaluate(() => (window as any).disposeCommentOverlay());
  await page.clock.fastForward(6001);
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
});

test('paused comments do not delay the existing 700 ms result transition', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-banter').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-banter.battle"]').click();
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
  await page.getByTestId('battle-comments-pause').click();
  for (let i = 0; i < 60 && await page.getByTestId('outcome').textContent() !== 'Victory'; i++) {
    const target = Number(await page.getByTestId('hp-enemy-1').getAttribute('value')) > 0 ? 'enemy-1' : 'enemy-2';
    await page.getByRole('button', { name: /^Test Strike/ }).click();
    await page.getByRole('button', { name: new RegExp(`^Target ${target},`) }).click();
    await page.getByRole('button', { name: 'Use Test Strike', exact: true }).click();
  }
  await expect(page.getByTestId('outcome')).toHaveText('Victory');
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  await page.clock.runFor(699);
  await expect(page.getByTestId('app-result')).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(page.getByTestId('app-result-title')).toHaveText('Campaign complete');
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
});

test('terminal opening drops buffered comments instead of mounting a stale screen', async ({ page }) => {
  await page.goto('/shell.html');
  await page.evaluate(async (path) => {
    const { default: content } = await import(path);
    content.actors[0].speed = 1;
    content.actors[1].speed = 100;
    content.actors[1].attackBonus = 100;
    content.abilities[0].effects[0].amount = 100;
  }, '/@fs' + resolve('data/prototype/console.json') + '?import');
  await page.getByTestId('menu-start-app-banter').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-banter.battle"]').click();
  await expect(page.getByTestId('app-result-title')).toHaveText('Defeat');
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
  await expect(page.locator('canvas')).toHaveCount(0);
});

test('immediate replacement during opening cannot mount comments from the old run', async ({ page }) => {
  await page.goto('/shell.html');
  await page.getByTestId('menu-start-app-banter').click();
  await enterCurrentStage(page);
  await page.evaluate(() => {
    (document.querySelector('[data-node-id="app-banter.battle"]') as HTMLElement).click();
    (document.querySelector('[data-testid="app-menu"]') as HTMLElement).click();
  });
  await expect(page.getByTestId('app-menu-screen')).toBeVisible();
  await expect(page.getByTestId('battle-comments')).toHaveCount(0);
  await page.getByTestId('save-slot').nth(1).click();
  await page.getByTestId('menu-start-app-banter').click();
  await enterCurrentStage(page);
  await page.locator('[data-node-id="app-banter.battle"]').click();
  await expect(page.getByTestId('battle-comments')).toHaveCount(1);
  await expect(page.getByTestId('battle-comment-text')).toHaveText('Ready when you are.');
});
