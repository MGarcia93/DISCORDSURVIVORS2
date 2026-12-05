import { describe, expect, it } from 'vitest';
import { partyOf, resolveFixtureTactical, storyCampaignFixture } from '../web/app/fixtures.js';
import { storyBattleContent, storyBattleSetups } from '../web/app/storyBattles.js';
import { loadContent } from '../src/content/loadContent.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { STARTING_POTIONS } from '../web/app/storyLoot.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import type { StepDefinition } from '../src/campaign/campaignDefinition.js';

const steps = storyCampaignFixture.definition.chapters
  .flatMap((chapter) => chapter.stages.flatMap((stage) => stage.steps));
const fights = steps.filter((step): step is Extract<StepDefinition, { type: 'combat' | 'boss' }> =>
  step.type === 'combat' || step.type === 'boss');
const party = partyOf(storyCampaignFixture);
const loaded = loadContent(JSON.stringify(storyBattleContent), catalogIds(audioCatalog));
if (!loaded.ok) throw new Error(loaded.error.message);
const content = loaded.value;
const resources = initializeRunResources(content, storyCampaignFixture.encounterId!, party);

describe('authored campaign combat content', () => {
  it('gives every combat and boss step an authored encounter and map', () => {
    expect(fights).toHaveLength(50);
    for (const step of fights) {
      expect(storyBattleSetups[step.encounterId], step.id).toBeDefined();
      expect(storyCampaignFixture.unavailableSteps?.[step.id], step.id).toBeUndefined();
      expect(resolveFixtureTactical(storyCampaignFixture, step.encounterId), step.id).toBeDefined();
    }
    for (const [id, setup] of Object.entries(storyBattleSetups)) {
      expect(setup.setup.inventory, id).toEqual([{ potionId: 'potion', quantity: STARTING_POTIONS }]);
    }
  });

  it('composes every encounter with the default party and its authored cells', () => {
    expect(resources.ok).toBe(true);
    if (!resources.ok) return;
    for (const step of fights) {
      const setup = resolveFixtureTactical(storyCampaignFixture, step.encounterId)!;
      const prepared = prepareTacticalCampaignBattle(content, step.encounterId, 2, party,
        resources.value, [], setup.setup);
      expect(prepared.ok, `${step.id}: ${prepared.ok ? '' : prepared.error.path + ': ' + prepared.error.message}`).toBe(true);
    }
  });
});
