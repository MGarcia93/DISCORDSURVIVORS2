import { expect, test } from 'vitest';
import heroCatalog from '../data/combat/heroes.json' with { type: 'json' };
import type { HeroRecord } from '../src/content/combatFiles.js';
import { loadContent } from '../src/content/loadContent.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { createCampaign } from '../src/campaign/campaignState.js';
import { decodeCampaignSnapshot } from '../src/persistence/campaignSnapshot.js';
import type { CampaignSaveContext } from '../src/persistence/campaignSnapshot.js';
import { initialProgression } from '../src/progression/progression.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { partyOf, storyCampaignFixture } from '../web/app/fixtures.js';
import { storyBattleContent } from '../web/app/storyBattles.js';

const heroes = heroCatalog.heroes as unknown as readonly HeroRecord[];
const party = partyOf(storyCampaignFixture);
const content = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
if (!content.ok) throw new Error(content.error.message);
const resources = initializeRunResources(content.value, storyCampaignFixture.encounterId!, party);
if (!resources.ok) throw new Error(resources.error.message);
const created = createCampaign(storyCampaignFixture.definition, storyCampaignFixture.references, { instanceId: 'progression-save' });
if (!created.ok) throw new Error(created.error.message);
const checkpoint = created.value.checkpoint();
if (!checkpoint) throw new Error('Expected a ready checkpoint');
const context: CampaignSaveContext = {
  definition: storyCampaignFixture.definition, references: storyCampaignFixture.references,
  initialResources: resources.value, sceneIds: [...(storyCampaignFixture.sceneIds ?? [])], choices: {},
};
const resolve = (id: string) => id === storyCampaignFixture.id ? context : undefined;
const base = {
  saveVersion: 2, fixtureId: storyCampaignFixture.id, campaign: checkpoint,
  party, resources: resources.value, consumedScenes: [], progression: initialProgression(party, heroes),
};

test('round-trips character progression inside the campaign save', () => {
  const decoded = decodeCampaignSnapshot(JSON.stringify(base), resolve);
  expect(decoded.ok).toBe(true);
  if (!decoded.ok) return;
  expect(decoded.snapshot.progression).toEqual(base.progression);
  const legacy = (({ progression: _progression, ...rest }) => rest)(base);
  const old = decodeCampaignSnapshot(JSON.stringify(legacy), resolve);
  expect(old.ok).toBe(true);
  if (old.ok) expect(Object.hasOwn(old.snapshot, 'progression')).toBe(false);
});

test('rejects malformed progression without touching the rest of the save', () => {
  const first = base.progression.characters[0]!;
  for (const progression of [
    null,
    { characters: [first], awardedSteps: ['a', 'a'] },
    { characters: [{ ...first, xp: -1 }], awardedSteps: [] },
    { characters: [{ ...first, level: 0 }], awardedSteps: [] },
    { characters: [{ ...first, level: 6 }], awardedSteps: [] },
    { characters: [{ ...first, xp: 1.5 }], awardedSteps: [] },
    { characters: [first, { ...first }], awardedSteps: [] },
    { characters: [{ ...first, learnedAbilityIds: ['a', 'a'] }], awardedSteps: [] },
    { characters: [{ ...first, extra: true }], awardedSteps: [] },
    { characters: [first], awardedSteps: [], extra: true },
  ]) {
    const raw = JSON.stringify({ ...base, progression });
    const result = decodeCampaignSnapshot(raw, resolve);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('invalid');
  }
});
