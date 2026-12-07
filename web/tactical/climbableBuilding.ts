import type { ConditionResult } from '../../src/combat/conditionCombat.js';
import type { TacticalSession } from '../../src/combat/tacticalSession.js';
import type { EncounterDefinition } from '../../src/content/types.js';
import { mergeCombatContent, type CombatFiles } from '../../src/content/combatFiles.js';
import { loadContent } from '../../src/content/loadContent.js';
import { loadBattleMap } from '../../src/content/battleMap.js';
import { initializeRunResources } from '../../src/integration/campaignBattle.js';
import { prepareTacticalCampaignBattle } from '../../src/integration/tacticalCampaignBattle.js';
import { squadBindings, DEFAULT_SQUAD } from '../app/squad.js';
import { catalogIds } from '../audio/catalog.js';
import { audioCatalog } from '../audio/catalogData.js';
import { atlasPack } from './environments.js';
import type { BoardAppearance } from './tileset.js';
import type { BoardProp } from './themes.js';
import mapSource from '../../data/maps/dev/climbable-building.json' with { type: 'json' };
import encounters from '../../data/encounters/dev-climbable-building.json' with { type: 'json' };
import abilities from '../../data/combat/abilities.json' with { type: 'json' };
import heroes from '../../data/combat/heroes.json' with { type: 'json' };
import enemies from '../../data/combat/enemies.json' with { type: 'json' };

/** Non-canonical, exterior-only terrain proof; no campaign progress or save storage. */
export const CLIMBABLE_BUILDING_MAP = loadBattleMap(mapSource);
export const CLIMBABLE_BUILDING_START = { x: 9, y: 9 } as const;

const dungeon = atlasPack('dungeon')!;
const left = dungeon.terrain.frames.cliff_flagstone_left!;
const right = dungeon.terrain.frames.cliff_flagstone_right!;
const door = dungeon.props.frames.wooden_door_01!;
const doorAnchor = door.anchor ?? { x: door.frame.w / 2, y: door.frame.h };

/** Reuse the supplied masonry crops at every wall level, without changing the shared atlas. */
export const CLIMBABLE_BUILDING_APPEARANCE: BoardAppearance = {
  pack: { ...dungeon,
    terrain: { ...dungeon.terrain, frames: { ...dungeon.terrain.frames,
      cliff_rock_left: { ...left, terrain: 'rock' },
      cliff_rock_right: { ...right, terrain: 'rock' },
    } },
    props: { ...dungeon.props, frames: { ...dungeon.props.frames,
      // Ground contact on the facade face, rather than floating at roof height.
      wooden_door_01: { ...door, anchor: { x: doorAnchor.x - 32, y: doorAnchor.y + 16 } },
    } },
  },
  materials: CLIMBABLE_BUILDING_MAP.materials,
};
export const CLIMBABLE_BUILDING_PROPS: readonly BoardProp[] = CLIMBABLE_BUILDING_MAP.props
  .map((prop) => ({ ...prop, kind: 'decoration' as const }));

export function createClimbableBuildingSession(seed = 2): ConditionResult<TacticalSession> {
  // Authored JSON crosses the same runtime validator as the real combat files.
  const files = { abilities, heroes, enemies } as unknown as CombatFiles;
  const definitions = encounters.map(({ mapId: _mapId, ...encounter }) => encounter) as unknown as readonly EncounterDefinition[];
  const content = loadContent(JSON.stringify(mergeCombatContent(files, definitions)), catalogIds(audioCatalog));
  if (!content.ok) return content;
  const bindings = squadBindings(DEFAULT_SQUAD);
  const resources = initializeRunResources(content.value, encounters[0]!.id, bindings);
  if (!resources.ok) return resources;
  const prepared = prepareTacticalCampaignBattle(content.value, encounters[0]!.id, seed, bindings,
    resources.value, [], { terrain: CLIMBABLE_BUILDING_MAP.terrain,
      sightBlockers: CLIMBABLE_BUILDING_MAP.sightBlockers });
  return prepared.ok ? { ok: true, value: prepared.value.session } : prepared;
}
