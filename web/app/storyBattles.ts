import ambush from '../../data/maps/c1/road-ambush.json' with { type: 'json' };
import patrol from '../../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import reinforcements from '../../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };
import encounters from '../../data/encounters/c1-stage1.json' with { type: 'json' };
import abilities from '../../data/combat/abilities.json' with { type: 'json' };
import heroes from '../../data/combat/heroes.json' with { type: 'json' };
import enemies from '../../data/combat/enemies.json' with { type: 'json' };
import { mergeCombatContent } from '../../src/content/combatFiles.js';
import { loadBattleMap } from '../../src/content/battleMap.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../../src/combat/planEnemyTurn.js';
import { atlasPack } from '../tactical/environments.js';
import { catalogIds } from '../audio/catalog.js';
import { audioCatalog } from '../audio/catalogData.js';
import { POTION_HEALING } from './storyLoot.js';
import type { AppFixture } from './fixtureTypes.js';

const maps = [ambush, patrol, reinforcements].map((map) => loadBattleMap(map, catalogIds(audioCatalog)));
export const storyBattleContent = mergeCombatContent(
  { abilities, heroes, enemies } as never,
  encounters.map(({ mapId: _mapId, ...encounter }) => encounter) as never,
);

/** Resolve once at composition time: unknown maps/assets never silently become demo terrain. */
export const storyBattleSetups: Readonly<Record<string, AppFixture['tactical']>> = Object.fromEntries(encounters.map((encounter) => {
  const map = maps.find((entry) => entry.id === encounter.mapId);
  if (!map) throw new Error(`Unknown story map: ${encounter.mapId}`);
  const pack = atlasPack(map.tileset);
  if (!pack) throw new Error(`Unknown story tileset: ${map.tileset}`);
  for (const tile of map.materials) {
    if (!Object.values(pack.terrain.frames).some((frame) => frame.type === 'ground' && frame.terrain === tile.material)) {
      throw new Error(`Unknown material in story map ${map.id}: ${tile.material}`);
    }
  }
  for (const prop of map.props) if (!pack.props.frames[prop.sprite]) throw new Error(`Unknown story prop: ${prop.sprite}`);
  return [encounter.id, { setup: { terrain: map.terrain, sightBlockers: map.sightBlockers,
    potions: [{ id: 'potion', healing: POTION_HEALING, target: 'self' as const, range: 0, maxElevationDelta: 0 }] },
    profile: { ...DEFAULT_TACTICAL_AI_PROFILE, slack: 2 }, ...(pack.theme === undefined ? {} : { theme: pack.theme }),
    props: map.props.map((prop) => ({ ...prop, kind: 'decoration' as const })),
    ...(map.ambience === undefined ? {} : { ambience: map.ambience }),
    appearance: { pack, materials: map.materials } }];
}));
