import { describe, expect, it } from 'vitest';
import prototype from '../data/prototype/content.json' with { type: 'json' };
import {
  loadContent, createEncounter, createRandomState, createConditionCombat, createAbilityUses,
  beginCombatTurn, endCombatTurn, inflictCondition, rescueAlly, useContentMultiAttack,
  combatOutcome, finalizeCombat, exportCombatSnapshot, importCombatSnapshot,
} from '../src/index.js';
import type { CombatSnapshot, ConditionResult } from '../src/index.js';
function value<T>(result: ConditionResult<T>): T {
  if (!result.ok) throw new Error(result.error.message);
  return result.value;
}
function initial(): CombatSnapshot {
  const source = { ...prototype, abilities: prototype.abilities.map((ability, i) => i === 0
    ? { ...ability, effects: [{ type: 'damage', amount: 1 }, { type: 'damage', amount: 1 }] }
    : ability) };
  const content = value(loadContent(JSON.stringify(source)));
  const encounter = value(createEncounter(content, 'test-4v2'));
  const combat = value(createConditionCombat(encounter, value(createRandomState(42))));
  const uses = value(createAbilityUses(encounter, [{ abilityId: 'test-strike', maxUses: 3 }]));
  return { schemaVersion: 1, content, combat, uses };
}
function saved(input: CombatSnapshot): string {
  return value(exportCombatSnapshot(input.content, input.combat, input.uses));
}
function next(input: CombatSnapshot, outputs?: unknown[]): CombatSnapshot {
  let combat = input.combat;
  if (combat.turn) combat = value(endCombatTurn(combat));
  if (value(combatOutcome(combat.encounter)).outcome !== 'ongoing') return { ...input, combat };
  combat = value(beginCombatTurn(combat));
  const actor = combat.encounter.combatants.find((entry) => entry.id === combat.turn?.actorId)!;
  const target = combat.encounter.combatants.find((entry) => entry.side !== actor.side && entry.status === 'alive');
  if (actor.status !== 'alive' || !target) return { ...input, combat };
  const result = useContentMultiAttack(input.content, combat, input.uses, {
    abilityId: 'test-strike', targetId: target.id, attackBonus: 3, defense: 12,
  });
  outputs?.push(result);
  return result.ok ? { ...input, combat: result.value.combat, uses: result.value.uses } : { ...input, combat };
}
describe('versioned combat snapshots', () => {
  it('round-trips the whole state without mutating inputs and isolates restored data', () => {
    const original = initial();
    const before = JSON.stringify(original);
    const first = value(importCombatSnapshot(saved(original)));
    const second = value(importCombatSnapshot(saved(original)));
    expect(first).toEqual(original);
    expect(saved(first)).toBe(saved(original));
    first.combat.encounter.combatants[0]!.hp = 1;
    first.combat.encounter.combatants[0]!.abilityIds.push('local');
    expect(JSON.stringify(original)).toBe(before);
    expect(second.combat.encounter.combatants[0]?.hp).toBe(20);
    expect(Object.isFrozen(first.content)).toBe(true);
    expect(Object.isFrozen(first.content.abilities[0]?.effects[0])).toBe(true);
  });
  it('round-trips an optional ability description inside the saved content', () => {
    const original = initial();
    const source = { ...original.content, abilities: original.content.abilities.map((ability, index) => index === 0
      ? { ...ability, description: 'A measured swing.' } : ability) };
    const content = value(loadContent(JSON.stringify(source)));
    const restored = value(importCombatSnapshot(saved({ ...original, content })));
    expect(restored.content.abilities[0]?.description).toBe('A measured swing.');
  });
  it('resumes identically across repeated saves with partial readiness, RNG and spent charges', () => {
    let original = next(initial());
    original = { ...original, combat: value(inflictCondition(original.combat, 'enemy-2', { type: 'poisoned', turns: 3, damage: 2 })) };
    original = { ...original, combat: value(inflictCondition(original.combat, 'ally-3', { type: 'prone', turns: 2 })) };
    let restored = value(importCombatSnapshot(saved(original)));
    const originalOutputs: unknown[] = [];
    const restoredOutputs: unknown[] = [];
    expect(original.combat.turn?.acted).toBe(true);
    for (let i = 0; i < 24; i++) {
      original = next(original, originalOutputs);
      restored = next(restored, restoredOutputs);
      expect(restored).toEqual(original);
      expect(restoredOutputs).toEqual(originalOutputs);
      restored = value(importCombatSnapshot(saved(restored)));
    }
    expect(restored.combat.random).toEqual(original.combat.random);
    expect(restored.uses).toEqual(original.uses);
  });
  it('preserves rescue usage and zero-readiness re-entry without enabling another rescue', () => {
    const snapshot = initial();
    snapshot.combat.encounter.combatants[1]!.hp = 0;
    snapshot.combat.encounter.combatants[1]!.status = 'downed';
    let combat = value(beginCombatTurn(value(createConditionCombat(snapshot.combat.encounter, snapshot.combat.random))));
    combat = value(rescueAlly(combat, 'ally-2'));
    const restored = value(importCombatSnapshot(saved({ ...snapshot, combat })));
    expect(restored.combat.rescuedBy).toEqual(['ally-1']);
    expect(restored.combat.timeline.actors.find((actor) => actor.id === 'ally-2')?.readiness).toBe(0);
    expect(restored.combat.encounter.combatants[1]).toMatchObject({ hp: 5, status: 'alive' });
    expect(rescueAlly(restored.combat, 'ally-2').ok).toBe(false);
  });
  it('retains fresh own-turn conditions and blocked-turn behavior', () => {
    const state = initial();
    let combat = value(beginCombatTurn(state.combat));
    combat = value(inflictCondition(combat, 'ally-1', { type: 'stunned', turns: 2 }));
    combat = value(inflictCondition(combat, 'ally-1', { type: 'poisoned', turns: 2, damage: 2 }));
    const restored = value(importCombatSnapshot(saved({ ...state, combat })));
    expect(value(endCombatTurn(restored.combat))).toEqual(value(endCombatTurn(combat)));
    expect(value(endCombatTurn(restored.combat)).conditions.every((entry) => entry.turns === 2)).toBe(true);
  });
  it('preserves a turn whose actor just fell from start-of-turn poison', () => {
    const state = initial();
    state.combat.encounter.combatants[0]!.hp = 2;
    let combat = value(inflictCondition(state.combat, 'ally-1', { type: 'poisoned', turns: 2, damage: 2 }));
    combat = value(beginCombatTurn(combat));
    const restored = value(importCombatSnapshot(saved({ ...state, combat })));
    expect(restored.combat.turn).toEqual({ actorId: 'ally-1', acted: false });
    expect(restored.combat.encounter.combatants[0]).toMatchObject({ hp: 0, status: 'downed' });
    expect(value(endCombatTurn(restored.combat))).toEqual(value(endCombatTurn(combat)));
  });
  it('persists deaths and terminal encounters including an empty timeline', () => {
    const state = initial();
    for (const actor of state.combat.encounter.combatants) {
      actor.hp = 0; actor.status = actor.side === 'ally' ? 'downed' : 'alive';
      if (actor.side === 'enemy') actor.hp = actor.maxHp;
    }
    const closed = value(finalizeCombat(state.combat.encounter));
    const combat = value(createConditionCombat(closed.encounter, state.combat.random));
    const restored = value(importCombatSnapshot(saved({ ...state, combat })));
    expect(restored.combat.encounter.combatants.slice(0, 4).map((actor) => actor.status)).toEqual(['dead', 'dead', 'dead', 'dead']);
    const allDead = { ...combat, encounter: {
      ...combat.encounter, combatants: combat.encounter.combatants.map((actor) => ({ ...actor, hp: 0, status: 'dead' as const })),
    }, timeline: { ...combat.timeline, actors: [] } };
    expect(value(importCombatSnapshot(saved({ ...state, combat: allDead }))).combat.timeline.actors).toEqual([]);
  });
  it('retains historical usage entries for roster members absent from this encounter', () => {
    const state = initial();
    const uses = [...state.uses, { actorId: 'reserve-hero', abilityId: 'test-strike', maxUses: 2, remaining: 1 }];
    expect(value(importCombatSnapshot(saved({ ...state, uses }))).uses).toEqual(uses);
  });
  it('keeps frozen onHit definitions and resumes their effects exactly', () => {
    const state = initial();
    const source = { ...state.content, abilities: state.content.abilities.map((ability, index) => index === 0
      ? { ...ability, onHit: [{ type: 'poisoned', turns: 2, damage: 2 }] } : ability) };
    const content = value(loadContent(JSON.stringify(source)));
    const original = { ...state, content };
    const restored = value(importCombatSnapshot(saved(original)));
    expect(Object.isFrozen(restored.content.abilities[0]?.onHit?.[0])).toBe(true);
    expect(next(restored)).toEqual(next(original));
  });
  it('rejects syntax errors and unsupported versions without changing the active game', () => {
    const state = initial(); const before = JSON.stringify(state);
    expect(importCombatSnapshot('{')).toMatchObject({ ok: false, error: { code: 'invalid-json' } });
    expect(importCombatSnapshot(JSON.stringify({ ...state, schemaVersion: 2 })))
      .toMatchObject({ ok: false, error: { code: 'unsupported-snapshot-version', path: 'schemaVersion' } });
    expect(JSON.stringify(state)).toBe(before);
  });
  it('rejects corrupt references, counters, statuses, timing and unknown fields', () => {
    const state = initial();
    const combat = state.combat;
    const corruptions = [
      { ...state, ignored: true }, { ...state, content: { ...state.content, actors: [] } },
      { ...state, combat: { ...combat, ignored: true } },
      { ...state, combat: { ...combat, random: { algorithm: 'other', value: 1 } } },
      { ...state, combat: { ...combat, random: { algorithm: 'xorshift32-v1', value: 0 } } },
      { ...state, combat: { ...combat, turn: { actorId: 'missing', acted: false } } },
      { ...state, combat: { ...combat, turn: { actorId: 'ally-1', acted: 'yes' } } },
      { ...state, combat: { ...combat, rescuedBy: ['missing'] } },
      { ...state, combat: { ...combat, rescuedBy: ['ally-1', 'ally-1'] } },
      { ...state, combat: { ...combat, timeline: { ...combat.timeline, time: -1 } } },
      { ...state, combat: { ...combat, timeline: { ...combat.timeline, actors: [] } } },
      { ...state, combat: { ...combat, timeline: { ...combat.timeline, actors: [...combat.timeline.actors].reverse() } } },
      { ...state, combat: { ...combat, timeline: { ...combat.timeline, actors: combat.timeline.actors.map((actor) => ({ ...actor, readiness: 101 })) } } },
      { ...state, combat: { ...combat, timeline: { ...combat.timeline, actors: combat.timeline.actors.map((actor) => ({ ...actor, speed: actor.speed / 2 })) } } },
      { ...state, combat: { ...combat, conditions: [{ actorId: 'missing', type: 'stunned', turns: 1, fresh: false }] } },
      { ...state, combat: { ...combat, conditions: [{ actorId: 'ally-1', type: 'poisoned', turns: 1, fresh: false }] } },
      { ...state, combat: { ...combat, conditions: [{ actorId: 'ally-1', type: 'stunned', turns: 1, fresh: true }] } },
      { ...state, combat: { ...combat, encounter: { ...combat.encounter, combatants: [...combat.encounter.combatants, combat.encounter.combatants[0]] } } },
      { ...state, combat: { ...combat, encounter: { ...combat.encounter, combatants: combat.encounter.combatants.map((actor) => ({ ...actor, hp: -1 })) } } },
      { ...state, combat: { ...combat, encounter: { ...combat.encounter, combatants: combat.encounter.combatants.map((actor) => ({ ...actor, status: 'dead' })) } } },
      { ...state, uses: [] }, { ...state, uses: [...state.uses, state.uses[0]] },
      { ...state, uses: state.uses.map((entry) => ({ ...entry, abilityId: 'missing' })) },
      { ...state, uses: state.uses.map((entry) => ({ ...entry, remaining: 999 })) },
    ];
    const before = JSON.stringify(state);
    for (const corrupted of corruptions) expect(importCombatSnapshot(JSON.stringify(corrupted)).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });
  it('validates export before JSON can silently turn invalid numeric values into null', () => {
    const state = initial();
    state.combat.encounter.combatants[0]!.hp = NaN;
    expect(exportCombatSnapshot(state.content, state.combat, state.uses).ok).toBe(false);
    expect(Number.isNaN(state.combat.encounter.combatants[0]!.hp)).toBe(true);
  });
});
