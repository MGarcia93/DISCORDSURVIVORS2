import prototype from '../../data/prototype/content.json' with { type: 'json' };
import { loadContent, createEncounter, createConditionCombat, createRandomState, createAbilityUses, exportCombatSnapshot } from '../../src/index.js';
import { migrateCombatSnapshotV1 } from '../../src/combat/tacticalSnapshot.js';
import { createTacticalSession, type TacticalSession } from '../../src/combat/tacticalSession.js';
import { createEscapeState } from '../../src/combat/escape.js';

export function value<T>(result: { ok: true; value: T } | { ok: false; error: { message: string } }): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}

/** Test-only balance and interaction policies, not approved character kits. */
export function sessionFixture(): TacticalSession {
  const legacy = value(loadContent(JSON.stringify(prototype)));
  const encounter = value(createEncounter(legacy, 'test-4v2'));
  const combat = value(createConditionCombat(encounter, value(createRandomState(123))));
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 3 }, { abilityId: 'test-heal', maxUses: 3 }]));
  const source = value(exportCombatSnapshot(legacy, combat, uses));
  const snapshot = value(migrateCombatSnapshotV1(source, {
    terrain: { width: 4, height: 3, tiles: Array.from({ length: 12 }, (_, i) => ({
      cell: { x: i % 4, y: Math.floor(i / 4) }, elevation: 0, blocked: false,
    })) },
    slots: encounter.combatants.map((actor) => ({ side: actor.side, position: actor.position,
      cell: { x: actor.position, y: actor.side === 'ally' ? 0 : 2 }, maxStep: 1 })),
    movement: null, sightBlockers: [],
  }));
  const content = value(loadContent(JSON.stringify({ ...prototype, schemaVersion: 2,
    abilities: prototype.abilities.map((ability) => ({ ...ability, uses: 3, tactical: {
      range: 4, maxElevationDelta: 1,
      area: ability.id === 'test-strike' ? [{ x: 0, y: 0 }, { x: 1, y: 0 }] : [{ x: 0, y: 0 }],
      targetFactions: [ability.id === 'test-strike' ? 'enemy' : 'ally'],
    } })),
    actors: prototype.actors.map((actor) => actor.id === 'test-enemy'
      ? { ...actor, ai: [{ abilityId: 'test-strike', rating: 2, condition: { type: 'always' as const }, target: { type: 'random-opponent' as const } }] }
      : actor),
  })));
  return value(createTacticalSession({
    schemaVersion: 1, snapshot: { ...snapshot, content },
    allowances: Object.fromEntries(encounter.combatants.map((actor) => [actor.id, 3])),
    potions: [{ id: 'small', healing: 5, target: 'self', range: 0, maxElevationDelta: 1 }],
    inventory: [{ potionId: 'small', quantity: 2 }],
    searches: [{ id: 'chest', cell: { x: 0, y: 1 }, range: 1, maxElevationDelta: 1,
      statistic: 'wisdom', difficulty: 0, potionId: 'small', retryOnFailure: false, attempted: false, found: false }],
    checks: encounter.combatants.map((actor) => ({ unitId: actor.id, statistic: 'wisdom', modifier: 0 })),
    escape: null,
  }));
}

/** The 4v2 fixture with an escape clock on the first enemy, still validated as a real session. */
export function sessionWithEscape(options: { afterTurns?: number; blocked?: boolean; turnsElapsed?: number; fired?: boolean } = {}): TacticalSession {
  const afterTurns = options.afterTurns ?? 2;
  const base = sessionFixture();
  const encounterId = base.snapshot.combat.encounter.encounterId;
  const escape = { combatantId: 'enemy-1', afterTurns };
  const source = { ...base.snapshot.content, encounters: base.snapshot.content.encounters
    .map((entry) => entry.id === encounterId ? { ...entry, escape } : entry) };
  const loaded = value(loadContent(JSON.stringify(source)));
  const declared = loaded.encounters.find((entry) => entry.id === encounterId)!;
  const clock = createEscapeState(declared.escape, options.blocked ?? false)!;
  return value(createTacticalSession({ ...base, snapshot: { ...base.snapshot, content: loaded },
    escape: { ...clock, turnsElapsed: options.turnsElapsed ?? 0, fired: options.fired ?? false } }));
}
