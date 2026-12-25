import { expect, test } from 'vitest';
import { storyCampaignFixture } from '../web/app/fixtures.js';
import type { StoryContext } from '../src/story/storyTypes.js';

const context = (flags: StoryContext['flags'] = {}, actors: StoryContext['actors'] = {}): StoryContext => ({
  flags, actors, members: {}, inventory: {}, history: [], results: {}, consumed: [],
});

test('branch-scoped effects follow the authored predicate', async () => {
  expect(await storyCampaignFixture.loadActivityEffects!('c1.s3.step4', undefined, context()))
    .toEqual({ sildar_resultado: 'combate' });
  expect(await storyCampaignFixture.loadActivityEffects!('c1.s3.step4', undefined,
    context({}, { 'actor.sildar': { status: 'dead' } }))).toEqual({ sildar_resultado: 'muerto' });
});

test('entry and option branch effects evaluate with the live story context', async () => {
  const rescued = await storyCampaignFixture.loadSceneEffects!('c2.s1.step2.event', undefined,
    context({ sildar_resultado: 'negociacion' }));
  expect(rescued['c2.sildar.rewardPaid']).toBe(true);
  const dead = await storyCampaignFixture.loadSceneEffects!('c2.s1.step2.event', undefined,
    context({ sildar_resultado: 'muerto' }));
  expect(dead['c2.sildar.rewardPaid']).toBeUndefined();

  const high = await storyCampaignFixture.loadOptionEffects!('c3.s1.step7.before', undefined,
    context({ puesto_cragmaw_alarma: true }));
  expect(high['c3.s1.step7.option.stealth']?.['castillo_cragmaw_alerta']).toBe('alta');
  const low = await storyCampaignFixture.loadOptionEffects!('c3.s1.step7.before', undefined,
    context({ puesto_cragmaw_alarma: false }));
  expect(low['c3.s1.step7.option.stealth']?.['castillo_cragmaw_alerta']).toBe('baja');
});

test('branches with pending conditions are skipped without inventing a flag', async () => {
  const effects = await storyCampaignFixture.loadSceneEffects!('c3.s2.step6.event', undefined, context());
  expect(effects.gundren_vivo).toBeUndefined();
});
