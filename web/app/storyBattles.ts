import ambush from '../../data/maps/c1/road-ambush.json' with { type: 'json' };
import patrol from '../../data/maps/c1/goblin-patrol.json' with { type: 'json' };
import reinforcements from '../../data/maps/c1/cragmaw-reinforcements.json' with { type: 'json' };
import trailBend from '../../data/maps/c1/trail-bend.json' with { type: 'json' };
import rootClearing from '../../data/maps/c1/root-clearing.json' with { type: 'json' };
import widePath from '../../data/maps/c1/wide-path.json' with { type: 'json' };
import caveMouth from '../../data/maps/c1/cave-mouth.json' with { type: 'json' };
import stage1Encounters from '../../data/encounters/c1-stage1.json' with { type: 'json' };
import stage2Encounters from '../../data/encounters/c1-stage2.json' with { type: 'json' };
import caveInterior from '../../data/maps/c1/cave-interior.json' with { type: 'json' };
import sildarChamber from '../../data/maps/c1/sildar-chamber.json' with { type: 'json' };
import klargChamber from '../../data/maps/c1/klarg-chamber.json' with { type: 'json' };
import villageStreet from '../../data/maps/c2/village-street.json' with { type: 'json' };
import tresendarHall from '../../data/maps/c2/tresendar-hall.json' with { type: 'json' };
import tresendarVault from '../../data/maps/c2/tresendar-vault.json' with { type: 'json' };
import tresendarStudy from '../../data/maps/c2/tresendar-study.json' with { type: 'json' };
import forestCamp from '../../data/maps/c3/forest-camp.json' with { type: 'json' };
import castleYard from '../../data/maps/c3/castle-yard.json' with { type: 'json' };
import castleHall from '../../data/maps/c3/castle-hall.json' with { type: 'json' };
import castleBoss from '../../data/maps/c3/castle-boss.json' with { type: 'json' };
import thundertree from '../../data/maps/c3/thundertree.json' with { type: 'json' };
import dragonTower from '../../data/maps/c3/dragon-tower.json' with { type: 'json' };
import mineGallery from '../../data/maps/c4/mine-gallery.json' with { type: 'json' };
import mineForge from '../../data/maps/c4/mine-forge.json' with { type: 'json' };
import spiderLair from '../../data/maps/c4/spider-lair.json' with { type: 'json' };
import c1Stage3 from '../../data/encounters/c1-stage3.json' with { type: 'json' };
import c2Campaign from '../../data/encounters/c2-campaign.json' with { type: 'json' };
import c3Campaign from '../../data/encounters/c3-campaign.json' with { type: 'json' };
import c4Campaign from '../../data/encounters/c4-campaign.json' with { type: 'json' };
import abilities from '../../data/combat/abilities.json' with { type: 'json' };
import heroes from '../../data/combat/heroes.json' with { type: 'json' };
import enemies from '../../data/combat/enemies.json' with { type: 'json' };
import { mergeCombatContent } from '../../src/content/combatFiles.js';
import { loadBattleMap } from '../../src/content/battleMap.js';
import { DEFAULT_TACTICAL_AI_PROFILE } from '../../src/combat/planEnemyTurn.js';
import { atlasPack, withArchitecture } from '../tactical/environments.js';
import { withCragmawRock } from '../tactical/cragmawArt.js';
import { catalogIds } from '../audio/catalog.js';
import { audioCatalog } from '../audio/catalogData.js';
import { resolveAtlasProp } from '../tactical/tileset.js';
import type { AppFixture } from './fixtureTypes.js';
import { CHEST_DIFFICULTY, POTION_HEALING, STARTING_POTIONS, STORY_CHESTS } from './storyLoot.js';

const encounters = [...stage1Encounters, ...stage2Encounters, ...c1Stage3, ...c2Campaign, ...c3Campaign, ...c4Campaign];
const maps = [ambush, patrol, reinforcements, trailBend, rootClearing, widePath, caveMouth,
  caveInterior, sildarChamber, klargChamber, villageStreet, tresendarHall, tresendarVault, tresendarStudy,
  forestCamp, castleYard, castleHall, castleBoss, thundertree, dragonTower, mineGallery, mineForge, spiderLair]
  .map((map) => loadBattleMap(map, catalogIds(audioCatalog)));
export const storyBattleContent = mergeCombatContent(
  { abilities, heroes, enemies } as never,
  encounters.map(({ mapId: _mapId, ...encounter }) => encounter) as never,
);

/** Resolve once at composition time: unknown maps/assets never silently become demo terrain. */
export const storyBattleSetups: Readonly<Record<string, AppFixture['tactical']>> = Object.fromEntries(encounters.map((encounter) => {
  const map = maps.find((entry) => entry.id === encounter.mapId);
  if (!map) throw new Error(`Unknown story map: ${encounter.mapId}`);
  const environment = atlasPack(map.tileset);
  if (!environment) throw new Error(`Unknown story tileset: ${map.tileset}`);
  const basePack = map.props.some((prop) => prop.atlas === 'architecture') ? withArchitecture(environment) : environment;
  const pack = withCragmawRock(map.id, basePack);
  for (const tile of map.materials) {
    if (tile.material === 'void') continue;
    if (!Object.values(pack.terrain.frames).some((frame) => frame.type === 'ground' && frame.terrain === tile.material)) {
      throw new Error(`Unknown material in story map ${map.id}: ${tile.material}`);
    }
  }
  for (const prop of map.props) if (!resolveAtlasProp(pack, prop.sprite, prop.atlas)) {
    throw new Error(`Unknown story prop: ${prop.sprite}`);
  }
  const chest = STORY_CHESTS[map.id];
  const alarmEvent = encounter.id === 'c1-s2-patrol' ? 'cragmaw-alarm'
    : encounter.id === 'c3-s1-alert' ? 'puesto-cragmaw-alarm' : null;
  return [encounter.id, { setup: {
    terrain: map.terrain,
    sightBlockers: map.sightBlockers,
    ...(alarmEvent === null ? {} : { deadline: { afterTurns: 3, onExpire: { event: alarmEvent } } }),
    potions: [{ id: 'potion', healing: POTION_HEALING, target: 'self', range: 0, maxElevationDelta: 0 }],
    inventory: [{ potionId: 'potion', quantity: STARTING_POTIONS }],
    ...(chest ? {
      searches: [{ id: `${map.id}-${chest.label}`, cell: chest.cell, range: chest.range, maxElevationDelta: 1,
        statistic: 'wisdom', difficulty: CHEST_DIFFICULTY, potionId: 'potion', retryOnFailure: false, attempted: false, found: false }],
      checks: [1, 2, 3, 4].map((index) => ({ unitId: `ally-${index}`, statistic: 'wisdom', modifier: 3 })),
    } : {}),
  },
    profile: { ...DEFAULT_TACTICAL_AI_PROFILE, slack: 2 }, ...(pack.theme === undefined ? {} : { theme: pack.theme }),
    props: map.props.map((prop) => ({ ...prop, kind: 'decoration' as const })),
    ...(map.ambience === undefined ? {} : { ambience: map.ambience }),
    appearance: { pack, materials: map.materials } }];
}));
