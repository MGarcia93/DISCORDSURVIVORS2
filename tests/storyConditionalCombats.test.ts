import { expect, test } from 'vitest';
import { storyCampaignFixture } from '../web/app/fixtures.js';
import { storyCampaignGraph } from '../src/story/campaignGraph.js';

async function starts(sceneId: string, optionId: string, seeds = 48): Promise<Set<boolean>> {
  const seen = new Set<boolean>();
  for (let index = 0; index < seeds; index += 1) {
    const outcome = await storyCampaignFixture.loadChoiceOutcome!(sceneId, optionId, { seed: `combat-${index}` });
    expect(outcome, `${sceneId}/${optionId}`).toBeDefined();
    seen.add(outcome!.startsActivity);
  }
  return seen;
}

test('conditional choice checks skip or start the same node combat', async () => {
  for (const [sceneId, optionId] of [
    ['c3.s1.step6.before', 'c3.s1.step6.option.hide'],
    ['c3.s2.step1.before', 'c3.s2.step1.option.messengers'],
    ['c3.s2.step1.before', 'c3.s2.step1.option.wall'],
    ['c3.s2.step1.before', 'c3.s2.step1.option.tower'],
    ['c3.s2.step2.before', 'c3.s2.step2.option.distract'],
    ['c3.s2.step2.before', 'c3.s2.step2.option.deceive'],
    ['c3.s2.step2.before', 'c3.s2.step2.option.hide'],
  ] as const) {
    const seen = await starts(sceneId, optionId);
    expect(seen, `${sceneId}/${optionId}`).toEqual(new Set([true, false]));
  }
  expect(await starts('c3.s1.step6.before', 'c3.s1.step6.option.attack')).toEqual(new Set([true]));
  expect(await starts('c3.s2.step1.before', 'c3.s2.step1.option.force')).toEqual(new Set([true]));
  expect(await starts('c3.s2.step2.before', 'c3.s2.step2.option.attack')).toEqual(new Set([true]));
  expect(await starts('c3.s2.step2.before', 'c3.s2.step2.option.follow')).toEqual(new Set([false]));
  expect(await starts('c3.s2.step2.before', 'c3.s2.step2.option.bribe')).toEqual(new Set([false]));
});

test('sequential entry combats stay in the same node through continuation steps', () => {
  const { definition } = storyCampaignGraph;
  const steps = definition.chapters.flatMap((chapter) => chapter.stages.flatMap((stage) => stage.steps));
  const first = steps.find((step) => step.id === 'c3.s3a.step2')!;
  const second = steps.find((step) => step.id === 'c3.s3a.step2.part2')!;
  expect(first).toMatchObject({ type: 'combat', encounterId: 'c3-s3a-ruins' });
  expect(second).toMatchObject({ type: 'combat', encounterId: 'c3-s3a-spiders' });
  expect(first.routes.map((route) => route.target)).toEqual([{ kind: 'step', id: 'c3.s3a.step2.part2' }]);
  expect(second.routes.map((route) => route.target)).toEqual([{ kind: 'step', id: 'c3.s3a.step3' }]);
  for (const id of ['c3.s1.step6', 'c3.s2.step1']) {
    const step = steps.find((entry) => entry.id === id)!;
    expect(step.type, id).toBe('combat');
  }
  expect(steps.find((step) => step.id === 'c3.s1.step6')).toMatchObject({ encounterId: 'c3-s1-explorers' });
  expect(steps.find((step) => step.id === 'c3.s2.step1')).toMatchObject({ encounterId: 'c3-s2-entry' });
});

test('continuation scenes render the between-combat dialogue and keep the same node flow', async () => {
  for (const sceneId of ['c3.s1.step6.before', 'c3.s2.step1.before', 'c3.s2.step2.before']) {
    const scene = await storyCampaignFixture.loadScene!(sceneId);
    expect(scene.steps.some((step) => step.kind === 'choice'), sceneId).toBe(true);
  }
  const before = await storyCampaignFixture.loadScene!('c3.s3a.step2.before');
  expect(before.steps.some((step) => step.kind === 'choice')).toBe(false);
  const middle = await storyCampaignFixture.loadScene!('c3.s3a.step2.part2.before');
  expect(middle.steps.some((step) => step.kind === 'choice')).toBe(true);
  const after = await storyCampaignFixture.loadScene!('c3.s3a.step2.part2.after');
  expect(after.steps.length).toBeGreaterThan(0);
  expect(Array.isArray(await storyCampaignFixture.loadBattleTriggers!('c3.s3a.step2.part2'))).toBe(true);
});
