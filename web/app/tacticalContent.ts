/**
 * Development content for the campaign fixtures (content schema v2).
 *
 * Demonstration numbers only: these fixtures prove the campaign circuit on the tactical board and
 * are not canonical balance. `data/prototype/console.json` stays untouched for the console harness.
 */
import type { TacticalBattleSetup } from '../../src/integration/tacticalCampaignBattle.js';
import type { BoardProp } from '../tactical/themes.js';
import { DEFAULT_TACTICAL_AI_PROFILE, type TacticalAiProfile } from '../../src/combat/planEnemyTurn.js';

export const TACTICAL_ENCOUNTER_ID = 'tactical-campaign';
export const CAMPAIGN_ENCOUNTER_ID = 'test-4v2';
export const TACTICAL_SEED = 2;

export const TACTICAL_AI_PROFILE: TacticalAiProfile = Object.freeze({ ...DEFAULT_TACTICAL_AI_PROFILE, slack: 2 });

const WIDTH = 9;
const HEIGHT = 9;
const HEIGHTS: readonly (readonly number[])[] = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 1, 1, 0, 0, 0],
  [0, 0, 1, 2, 2, 2, 1, 0, 0],
  [0, 0, 1, 2, 3, 2, 1, 0, 0],
  [0, 0, 0, 1, 2, 1, 0, 0, 0],
  [0, 0, 0, 0, 1, 0, 0, 0, 0],
  [0, 1, 0, 0, 0, 0, 0, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
];
const BLOCKED: readonly { x: number; y: number }[] = [
  { x: 3, y: 2 }, { x: 5, y: 2 }, { x: 3, y: 4 }, { x: 5, y: 4 },
];

const SELF = [{ x: 0, y: 0 }];

export const tacticalFixtureContent = {
  schemaVersion: 2,
  abilities: [
    { id: 'strike', name: 'Strike', target: 'enemy', effects: [{ type: 'damage', amount: 4 }],
      tactical: { range: 1, maxElevationDelta: 1, area: SELF, targetFactions: ['enemy'] } },
    { id: 'bow', name: 'Bow', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
      tactical: { range: 5, maxElevationDelta: 2, area: SELF, targetFactions: ['enemy'] } },
    { id: 'heal', name: 'Heal', target: 'ally', uses: 2, effects: [{ type: 'heal', amount: 4 }],
      tactical: { range: 3, maxElevationDelta: 2, area: SELF, targetFactions: ['ally'] } },
    { id: 'claw', name: 'Claw', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
      tactical: { range: 1, maxElevationDelta: 1, area: SELF, targetFactions: ['enemy'] } },
  ],
  actors: [
    { id: 'test-ally', name: 'Squire', maxHp: 20, speed: 10, attackBonus: 3, defense: 12,
      abilityIds: ['strike', 'bow', 'heal'], movement: { allowance: 4, maxStep: 1 } },
    { id: 'test-enemy', name: 'Raider', maxHp: 6, speed: 8, attackBonus: 2, defense: 11, abilityIds: ['claw'],
      movement: { allowance: 3, maxStep: 1 },
      ai: [{ abilityId: 'claw', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] },
  ],
  encounters: [{
    id: TACTICAL_ENCOUNTER_ID,
    combatants: [
      { id: 'ally-1', actorId: 'test-ally', side: 'ally', position: 0, cell: { x: 2, y: 8 }, elevation: 0 },
      { id: 'ally-2', actorId: 'test-ally', side: 'ally', position: 1, cell: { x: 3, y: 8 }, elevation: 0 },
      { id: 'ally-3', actorId: 'test-ally', side: 'ally', position: 2, cell: { x: 4, y: 8 }, elevation: 0 },
      { id: 'ally-4', actorId: 'test-ally', side: 'ally', position: 3, cell: { x: 5, y: 8 }, elevation: 0 },
      { id: 'enemy-1', actorId: 'test-enemy', side: 'enemy', position: 0, cell: { x: 3, y: 1 }, elevation: 1 },
      { id: 'enemy-2', actorId: 'test-enemy', side: 'enemy', position: 1, cell: { x: 5, y: 1 }, elevation: 1 },
    ],
  }],
} as const;

export const tacticalSetup: TacticalBattleSetup = {
  terrain: {
    width: WIDTH,
    height: HEIGHT,
    tiles: HEIGHTS.flatMap((row, y) => row.map((elevation, x) => ({
      cell: { x, y }, elevation, blocked: BLOCKED.some((entry) => entry.x === x && entry.y === y),
    }))),
  },
  sightBlockers: [],
  potions: [{ id: 'potion', healing: 6, target: 'self', range: 0, maxElevationDelta: 0 }],
  inventory: [{ potionId: 'potion', quantity: 2 }],
  searches: [{ id: 'chest', cell: { x: 2, y: 4 }, range: 1, maxElevationDelta: 1, statistic: 'wisdom',
    difficulty: 12, potionId: 'potion', retryOnFailure: false, attempted: false, found: false }],
  checks: [1, 2, 3, 4].map((index) => ({ unitId: `ally-${index}`, statistic: 'wisdom', modifier: 3 })),
};

/**
 * Shared campaign fixture content: the same identities the prototype used (`test-ally`,
 * `test-enemy`, `test-4v2`, `test-strike`, `test-heal`) with explicit tactical fields. Allies and
 * enemies start adjacent so a single Strike is in range without spending movement.
 */
export const campaignContent = {
  schemaVersion: 2,
  abilities: [
    { id: 'test-strike', name: 'Test Strike', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
      tactical: { range: 1, maxElevationDelta: 1, area: SELF, targetFactions: ['enemy'] } },
    { id: 'test-heal', name: 'Test Heal', target: 'ally', uses: 3, effects: [{ type: 'heal', amount: 2 }],
      tactical: { range: 2, maxElevationDelta: 2, area: SELF, targetFactions: ['ally'] } },
  ],
  actors: [
    { id: 'test-ally', name: 'Test Ally', maxHp: 20, speed: 10, attackBonus: 3, defense: 12,
      abilityIds: ['test-strike', 'test-heal'], movement: { allowance: 4, maxStep: 1 } },
    { id: 'test-enemy', name: 'Test Enemy', maxHp: 12, speed: 8, attackBonus: 2, defense: 11,
      abilityIds: ['test-strike'], movement: { allowance: 3, maxStep: 1 },
      ai: [{ abilityId: 'test-strike', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] },
  ],
  encounters: [{
    id: CAMPAIGN_ENCOUNTER_ID,
    combatants: [
      { id: 'ally-1', actorId: 'test-ally', side: 'ally', position: 0, cell: { x: 2, y: 1 }, elevation: 0 },
      { id: 'ally-2', actorId: 'test-ally', side: 'ally', position: 1, cell: { x: 2, y: 2 }, elevation: 0 },
      { id: 'ally-3', actorId: 'test-ally', side: 'ally', position: 2, cell: { x: 3, y: 0 }, elevation: 0 },
      { id: 'ally-4', actorId: 'test-ally', side: 'ally', position: 3, cell: { x: 3, y: 3 }, elevation: 0 },
      { id: 'enemy-1', actorId: 'test-enemy', side: 'enemy', position: 0, cell: { x: 3, y: 1 }, elevation: 0 },
      { id: 'enemy-2', actorId: 'test-enemy', side: 'enemy', position: 1, cell: { x: 3, y: 2 }, elevation: 0 },
    ],
  }],
} as const;

export const campaignSetup: TacticalBattleSetup = {
  terrain: {
    width: WIDTH,
    height: HEIGHT,
    tiles: Array.from({ length: WIDTH * HEIGHT }, (_, index) => ({
      cell: { x: index % WIDTH, y: Math.floor(index / WIDTH) }, elevation: 0, blocked: false,
    })),
  },
  sightBlockers: [],
  potions: [],
  inventory: [],
  searches: [],
  checks: [],
};


/** First story stage: dirt road through the forest, cart ambush props. */
const firstStageTrees: readonly { x: number; y: number }[] = [
  { x: 0, y: 1 }, { x: 1, y: 0 }, { x: 7, y: 1 }, { x: 8, y: 2 }, { x: 0, y: 5 },
  { x: 1, y: 6 }, { x: 7, y: 6 }, { x: 8, y: 7 }, { x: 2, y: 0 }, { x: 6, y: 0 },
];
const firstStageWreck: readonly { x: number; y: number }[] = [{ x: 6, y: 2 }, { x: 6, y: 3 }];
const firstStageHorses: readonly { x: number; y: number }[] = [{ x: 7, y: 3 }, { x: 7, y: 4 }];
const firstStageCart: readonly { x: number; y: number }[] = [{ x: 2, y: 6 }];
const firstStageArrows: readonly { x: number; y: number }[] = [{ x: 1, y: 4 }, { x: 8, y: 4 }];

export const firstStageRoad = [3, 4, 5].flatMap((x) => Array.from({ length: 9 }, (_unused, y) => ({ x, y })));

// Props are decorative for now: blocking them changed pathfinding and battle pacing.
const firstStageBlocked: readonly { x: number; y: number }[] = [];

export const firstStageProps: readonly BoardProp[] = [
  ...firstStageTrees.map((cell) => ({ cell, kind: 'tree' as const })),
  ...firstStageWreck.map((cell) => ({ cell, kind: 'wreck' as const })),
  ...firstStageHorses.map((cell) => ({ cell, kind: 'horse' as const })),
  ...firstStageCart.map((cell) => ({ cell, kind: 'cart' as const })),
  ...firstStageArrows.map((cell) => ({ cell, kind: 'arrows' as const })),
];

export const firstStageSetup: TacticalBattleSetup = {
  terrain: {
    width: WIDTH,
    height: HEIGHT,
    tiles: Array.from({ length: WIDTH * HEIGHT }, (_, index) => {
      const cell = { x: index % WIDTH, y: Math.floor(index / WIDTH) };
      return { cell, elevation: 0, blocked: firstStageBlocked.some((entry) => entry.x === cell.x && entry.y === cell.y) };
    }),
  },
  sightBlockers: [],
  potions: [],
  inventory: [],
  searches: [],
  checks: [],
};
