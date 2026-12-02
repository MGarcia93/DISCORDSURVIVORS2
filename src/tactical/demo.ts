/**
 * Playable tactical demo for W8.
 *
 * Demonstration content only: names, HP and ability values are provisional and are NOT canonical
 * balance. The domain rules, seed and persistence are the real ones.
 */
import { loadContent } from '../content/loadContent.js';
import type { Content } from '../content/types.js';
import { createConditionCombat, type ConditionResult, type ConditionCombat } from '../combat/conditionCombat.js';
import { createAbilityUses, contentAbilityLimits } from '../combat/abilityUses.js';
import { createRandomState, type RandomState } from '../combat/random.js';
import { createBoard, type Cell, type TacticalBoard } from '../combat/board.js';
import { createTacticalSession, type TacticalSession } from '../combat/tacticalSession.js';
import { DEFAULT_TACTICAL_AI_PROFILE, type TacticalAiProfile } from '../combat/planEnemyTurn.js';
import type { Combatant, EncounterState } from '../combat/createEncounter.js';

export const DEMO_SEED = 20261130;
export const DEMO_AI_PROFILE: TacticalAiProfile = Object.freeze({ ...DEFAULT_TACTICAL_AI_PROFILE, slack: 4 });

const HEIGHTS: readonly (readonly number[])[] = [
  [1, 1, 0, 0, 1, 0],
  [1, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 1, 0],
  [0, 1, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0],
];
const COLUMNS = 6;
const ROWS = 6;
const BLOCKED: readonly Cell[] = [{ x: 2, y: 2 }];

const CROSS: readonly Cell[] = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

const DEMO_CONTENT = {
  schemaVersion: 2,
  abilities: [
    { id: 'sword', name: 'Sword', target: 'enemy', effects: [{ type: 'damage', amount: 4 }],
      tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
    { id: 'bow', name: 'Bow', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
      tactical: { range: 5, maxElevationDelta: 2, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
    { id: 'fireball', name: 'Fireball', target: 'enemy', uses: 2, effects: [{ type: 'damage', amount: 5 }],
      tactical: { range: 4, maxElevationDelta: 2, area: CROSS, targetFactions: ['enemy'] } },
    { id: 'heal', name: 'Heal', target: 'ally', uses: 2, effects: [{ type: 'heal', amount: 5 }],
      tactical: { range: 3, maxElevationDelta: 2, area: [{ x: 0, y: 0 }], targetFactions: ['ally'] } },
    { id: 'claw', name: 'Claw', target: 'enemy', effects: [{ type: 'damage', amount: 3 }],
      tactical: { range: 1, maxElevationDelta: 1, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
    { id: 'spit', name: 'Spit', target: 'enemy', effects: [{ type: 'damage', amount: 4 }],
      tactical: { range: 3, maxElevationDelta: 2, area: [{ x: 0, y: 0 }], targetFactions: ['enemy'] } },
  ],
  actors: [
    { id: 'hero', name: 'Maga', maxHp: 24, speed: 12, attackBonus: 5, defense: 13,
      abilityIds: ['sword', 'fireball', 'heal'], movement: { allowance: 4, maxStep: 1 } },
    { id: 'ranger', name: 'Arquera', maxHp: 20, speed: 14, attackBonus: 5, defense: 12,
      abilityIds: ['bow', 'heal'], movement: { allowance: 5, maxStep: 2 } },
    { id: 'brute', name: 'Bruto', maxHp: 26, speed: 7, attackBonus: 3, defense: 11, abilityIds: ['claw'],
      movement: { allowance: 3, maxStep: 1 },
      ai: [{ abilityId: 'claw', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] },
    { id: 'spitter', name: 'Escupidor', maxHp: 18, speed: 9, attackBonus: 3, defense: 12, abilityIds: ['spit'],
      movement: { allowance: 3, maxStep: 1 },
      ai: [{ abilityId: 'spit', rating: 5, condition: { type: 'always' }, target: { type: 'random-opponent' } }] },
  ],
  encounters: [{
    id: 'tactical-demo',
    combatants: [
      { id: 'hero', actorId: 'hero', side: 'ally', position: 0, cell: { x: 0, y: 5 }, elevation: 0 },
      { id: 'ranger', actorId: 'ranger', side: 'ally', position: 1, cell: { x: 1, y: 5 }, elevation: 0 },
      { id: 'brute', actorId: 'brute', side: 'enemy', position: 0, cell: { x: 4, y: 0 }, elevation: 1 },
      { id: 'spitter', actorId: 'spitter', side: 'enemy', position: 1, cell: { x: 5, y: 1 }, elevation: 0 },
    ],
  }],
} as const;

export function demoContentSource(): string {
  return JSON.stringify(DEMO_CONTENT);
}

export function demoBoard(content: Content): TacticalBoard {
  const tiles = HEIGHTS.flatMap((row, y) => row.map((elevation, x) => ({
    cell: { x, y }, elevation, blocked: BLOCKED.some((block) => block.x === x && block.y === y),
  })));
  const encounter = content.encounters.find((entry) => entry.id === 'tactical-demo')!;
  const result = createBoard({
    width: COLUMNS, height: ROWS, tiles,
    units: encounter.combatants.map((entry) => ({
      id: entry.id,
      cell: entry.cell ?? { x: 0, y: 0 },
      maxStep: content.actors.find((actor) => actor.id === entry.actorId)?.movement?.maxStep ?? 1,
    })),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

function encounterState(content: Content): EncounterState {
  const encounter = content.encounters.find((entry) => entry.id === 'tactical-demo')!;
  const combatants: Combatant[] = encounter.combatants.map((entry) => {
    const actor = content.actors.find((definition) => definition.id === entry.actorId)!;
    return { id: entry.id, actorId: entry.actorId, side: entry.side, position: entry.position,
      hp: actor.maxHp, maxHp: actor.maxHp, speed: actor.speed, abilityIds: [...actor.abilityIds], status: 'alive' };
  });
  return { encounterId: encounter.id, combatants };
}

function seedState(seed: number): RandomState {
  const created = createRandomState(seed);
  if (!created.ok) throw new Error(created.error.message);
  return created.value;
}

/** Build the validated demo session; caller owns the returned immutable state. */
export function createDemoSession(seed = DEMO_SEED): ConditionResult<TacticalSession> {
  const loaded = loadContent(demoContentSource());
  if (!loaded.ok) return loaded;
  const content = loaded.value;
  const encounter = encounterState(content);
  const combat = createConditionCombat(encounter, seedState(seed));
  if (!combat.ok) return combat;
  const uses = createAbilityUses(encounter, contentAbilityLimits(content));
  if (!uses.ok) return uses;
  return createTacticalSession({
    schemaVersion: 1,
    snapshot: {
      schemaVersion: 2, content, combat: combat.value as ConditionCombat, uses: uses.value,
      board: demoBoard(content), movement: null, sightBlockers: BLOCKED,
    },
    allowances: { hero: 4, ranger: 5, brute: 3, spitter: 3 },
    potions: [{ id: 'potion', healing: 6, target: 'self', range: 0, maxElevationDelta: 1 }],
    inventory: [{ potionId: 'potion', quantity: 2 }],
    searches: [{ id: 'chest', cell: { x: 0, y: 3 }, range: 1, maxElevationDelta: 1, statistic: 'wisdom',
      difficulty: 11, potionId: 'potion', retryOnFailure: false, attempted: false, found: false }],
    checks: [{ unitId: 'hero', statistic: 'wisdom', modifier: 3 }, { unitId: 'ranger', statistic: 'wisdom', modifier: 1 },
      { unitId: 'brute', statistic: 'wisdom', modifier: -2 }, { unitId: 'spitter', statistic: 'wisdom', modifier: 0 }],
    deadline: null,
  });
}

export const DEMO_BOARD_SIZE = Object.freeze({ columns: COLUMNS, rows: ROWS });
