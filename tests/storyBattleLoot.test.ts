import { describe, expect, it } from 'vitest';
import { loadBattleMap } from '../src/content/battleMap.js';
import { loadContent } from '../src/content/loadContent.js';
import { initializeRunResources } from '../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../src/integration/tacticalCampaignBattle.js';
import { catalogIds } from '../web/audio/catalog.js';
import { audioCatalog } from '../web/audio/catalogData.js';
import { storyCampaignFixture, partyOf, resolveFixtureTactical } from '../web/app/fixtures.js';
import { storyBattleSetups } from '../web/app/storyBattles.js';
import { CHEST_DIFFICULTY, POTION_HEALING, STARTING_POTIONS, STORY_CHESTS } from '../web/app/storyLoot.js';
import ambush from '../data/maps/c1/road-ambush.json' with { type: 'json' };
import patrol from '../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import reinforcements from '../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };

const pairs = [
  { encounter: 'c1-s1-ambush', map: loadBattleMap(ambush as never) },
  { encounter: 'c1-s1-patrol', map: loadBattleMap(patrol as never) },
  { encounter: 'c1-s1-reinforcements', map: loadBattleMap(reinforcements as never) },
];

describe('story battle loot', () => {
  it('starts every stage-one encounter with the configured potion stock', () => {
    for (const [id, setup] of Object.entries(storyBattleSetups).filter(([id]) => id.startsWith('c1-s1-'))) {
      expect(setup.setup.potions, id).toEqual([
        { id: 'potion', healing: POTION_HEALING, target: 'self', range: 0, maxElevationDelta: 0 },
      ]);
      expect(setup.setup.inventory, id).toEqual([{ potionId: 'potion', quantity: STARTING_POTIONS }]);
      expect(setup.setup.checks, id).toHaveLength(4);
    }
  });

  it('feeds the tactical session with potions and the inspectable chest', async () => {
    const fixture = storyCampaignFixture;
    const loaded = loadContent(JSON.stringify(fixture.content), catalogIds(audioCatalog));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    const party = partyOf(fixture);
    const resources = initializeRunResources(loaded.value, fixture.encounterId!, party);
    expect(resources.ok).toBe(true);
    if (!resources.ok) return;
    const setup = resolveFixtureTactical(fixture, 'c1-s1-ambush');
    expect(setup).toBeDefined();
    const prepared = prepareTacticalCampaignBattle(loaded.value, 'c1-s1-ambush', 2, party, resources.value, [], setup!.setup);
    expect(prepared.ok).toBe(true);
    if (!prepared.ok) return;
    expect(prepared.value.session.inventory).toEqual([{ potionId: 'potion', quantity: STARTING_POTIONS }]);
    expect(prepared.value.session.searches).toHaveLength(1);
    expect(prepared.value.session.searches[0]!.potionId).toBe('potion');
  });

  it('ties each inspectable chest to a visible world prop at the same cell', () => {
    for (const { encounter, map } of pairs) {
      const chest = storyBattleSetups[encounter]?.setup.searches?.[0];
      expect(chest, map.id).toBeDefined();
      expect(chest!.difficulty, map.id).toBe(CHEST_DIFFICULTY);
      expect(chest!.cell, map.id).toEqual(STORY_CHESTS[map.id]!.cell);
      expect(map.props.some((prop) => prop.cell.x === chest!.cell.x && prop.cell.y === chest!.cell.y), map.id).toBe(true);
    }
  });
});
