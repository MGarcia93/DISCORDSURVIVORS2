import { expect, test } from 'vitest';
import { storyCampaignFixture } from '../web/app/fixtures.js';
import { GOLD_REWARD_FLAG, storyInventoryFlag } from '../src/integration/storyCampaign.js';
import { storyInventoryFromFlags } from '../web/app/storyContext.js';
import { createStoryCatalog } from '../src/story/storyCatalog.js';
import { loaders as c2 } from '../src/story/chapters/c2/catalog.js';

const emptyContext = {
  flags: {}, actors: {}, members: {}, inventory: {}, history: [], results: {}, consumed: [],
};
const event = { type: 'story.advanced' as const, documentId: '', blockId: '' };

test('authored grantReward effects become generic story inventory flags', async () => {
  expect(await storyCampaignFixture.loadActivityEffects!('c2.s3.step2'))
    .toEqual({ [storyInventoryFlag('llave_redbrands')]: 1 });
  const before = await storyCampaignFixture.loadSceneEffects!('c4.s2.step2.before');
  expect(before[storyInventoryFlag('vitality-potion')]).toBe(1);
  expect(Object.keys(before).some((key) => /copper|electrum|diamonds/.test(key))).toBe(false);
  const chest = await storyCampaignFixture.loadSceneEffects!('c4.s1.step5.before');
  expect(Object.keys(chest).some((key) => key.startsWith('inventory.'))).toBe(false);
});

test('story inventory facts are derived from persisted flags and drive the Redbrand key branch', async () => {
  const catalog = createStoryCatalog({ ...c2 });
  for (const [sceneId, cueId] of [['c2.s3.step5', 'c2.s3.step5.key'], ['c2.s3.step6', 'c2.s3.step6.openCell']] as const) {
    const document = await catalog.load(sceneId);
    const branch = document.cues.find((cue) => cue.type === 'branch' && cue.id === cueId);
    expect(branch, sceneId).toBeDefined();
    if (!branch || branch.type !== 'branch' || typeof branch.condition !== 'function') throw new Error('missing branch');
    const keyed = { ...emptyContext, inventory: storyInventoryFromFlags({ [storyInventoryFlag('llave_redbrands')]: 1 }) };
    const missing = { ...emptyContext, inventory: storyInventoryFromFlags({}) };
    expect(branch.condition(keyed, event), sceneId).toBe(true);
    expect(branch.condition(missing, event), sceneId).toBe(false);
  }
});

test('authored currency rewards become gold without a shop', async () => {
  const veteran = await storyCampaignFixture.loadSceneEffects!('c4.s2.step2.before');
  expect(veteran[GOLD_REWARD_FLAG]).toBe(6.65);
  const chest = await storyCampaignFixture.loadOptionEffects!('c4.s1.step5.event', undefined, emptyContext);
  expect(chest['c4.s1.step5.try-open']?.[GOLD_REWARD_FLAG]).toBe(129);
  const barthen = await storyCampaignFixture.loadSceneEffects!('c2.s1.step2.event', undefined,
    { ...emptyContext, flags: { sildar_resultado: 'muerto' } });
  expect(barthen[GOLD_REWARD_FLAG]).toBe(40);
});

test('the Redbrand key flag is readable from either giver step once persisted', async () => {
  const withKey = { ...emptyContext, inventory: storyInventoryFromFlags({
    [storyInventoryFlag('llave_redbrands')]: 1, [storyInventoryFlag('vitality-potion')]: 1,
  }) };
  expect(withKey.inventory.party?.items['llave_redbrands']).toBe(1);
  expect(withKey.inventory.party?.items['vitality-potion']).toBe(1);
});
